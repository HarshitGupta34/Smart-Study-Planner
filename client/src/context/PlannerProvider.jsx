import { useCallback, useEffect, useRef, useState } from "react";
import PlannerContext from "./PlannerContext.js";
import { apiRequest, jsonBody } from "../utils/api.js";
import { generateSchedule } from "../utils/scheduleGenerator.js";
import { useDemoAuth } from "./useDemoAuth.js";

const emptyAvailability = Array.from({ length: 7 }, (_, day) => ({ day, hours: 0 }));
const appliedRules = [
  "Higher priority first",
  "Nearest deadline breaks ties",
  "Estimated duration is split into up to 90-minute sessions",
  "Only configured available hours are used",
  "15-minute breaks are left between sessions",
];

export function PlannerProvider({ children }) {
  const { user } = useDemoAuth();
  const [state, setState] = useState({ subjects: [], tasks: [], exams: [], availability: emptyAvailability, sessions: [], generatedSchedule: { sessions: [], unscheduled: [], appliedRules } });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const availabilityQueues = useRef(new Map());
  const activeUserId = useRef(user?.id);

  const loadData = useCallback(async () => {
    const requestedUserId = user?.id;
    if (!requestedUserId) {
      setState({ subjects: [], tasks: [], exams: [], availability: emptyAvailability, sessions: [], generatedSchedule: { sessions: [], unscheduled: [], appliedRules } });
      setError("");
      return;
    }
    try {
      const [subjects, tasks, exams, availability, sessions] = await Promise.all([
        apiRequest("/subjects"),
        apiRequest("/tasks"),
        apiRequest("/exams"),
        apiRequest("/availability"),
        apiRequest("/study-sessions"),
      ]);
      if (activeUserId.current === requestedUserId) {
        setState({
          subjects,
          tasks,
          exams,
          availability,
          sessions,
          generatedSchedule: {
            sessions: sessions.filter((session) => session.source === "generated"),
            unscheduled: [],
            appliedRules,
          },
        });
        setError("");
      }
    } catch (requestError) {
      if (activeUserId.current === requestedUserId) setError(requestError.message || "Could not load planner data from MySQL.");
      throw requestError;
    }
  }, [user?.id]);

  const refresh = useCallback(async (showLoading = true) => {
    if (showLoading) setLoading(true);
    try { await loadData(); }
    finally { if (showLoading) setLoading(false); }
  }, [loadData]);

  useEffect(() => {
    activeUserId.current = user?.id;
    let active = true;
    if (!user?.id) {
      // oxlint-disable-next-line react/set-state-in-effect -- logout clears the previous user's remote data immediately.
      setState({ subjects: [], tasks: [], exams: [], availability: emptyAvailability, sessions: [], generatedSchedule: { sessions: [], unscheduled: [], appliedRules } });
      setError("");
      setLoading(false);
      return () => { active = false; };
    }
    setLoading(true);
    loadData().catch(() => {}).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [loadData, user?.id]);

  const mutate = async (request) => {
    setError("");
    try {
      const result = await request();
      await refresh(false);
      return result;
    } catch (requestError) {
      setError(requestError.message || "The MySQL request failed.");
      throw requestError;
    }
  };

  const addSubject = (subject) => mutate(() => apiRequest("/subjects", { method: "POST", body: jsonBody({ name: subject.name, difficulty: subject.difficulty, topics: subject.topicNames ?? [] }) }));
  const updateSubject = (id, changes) => mutate(() => apiRequest(`/subjects/${id}`, { method: "PUT", body: jsonBody(changes) }));
  const deleteSubject = (id) => mutate(() => apiRequest(`/subjects/${id}`, { method: "DELETE" }));

  const addTopic = (subjectId, topic) => mutate(() => apiRequest(`/subjects/${subjectId}/topics`, { method: "POST", body: jsonBody(topic) }));
  const toggleTopic = (subjectId, topicId) => {
    const topic = state.subjects.find((subject) => subject.id === subjectId)?.topics.find((entry) => entry.id === topicId);
    if (!topic) return Promise.reject(new Error("Topic not found. Refresh planner data and try again."));
    return mutate(() => apiRequest(`/subjects/${subjectId}/topics/${topicId}`, { method: "PUT", body: jsonBody({ status: topic.status === "done" ? "pending" : "done" }) }));
  };
  const deleteTopic = (subjectId, topicId) => mutate(() => apiRequest(`/subjects/${subjectId}/topics/${topicId}`, { method: "DELETE" }));

  const addTask = (task) => mutate(() => apiRequest("/tasks", { method: "POST", body: jsonBody(task) }));
  const updateTask = (id, changes) => mutate(() => apiRequest(`/tasks/${id}`, { method: "PUT", body: jsonBody(changes) }));
  const deleteTask = (id) => mutate(() => apiRequest(`/tasks/${id}`, { method: "DELETE" }));

  const addExam = (exam) => mutate(() => apiRequest("/exams", { method: "POST", body: jsonBody(exam) }));
  const updateExam = (id, changes) => mutate(() => apiRequest(`/exams/${id}`, { method: "PUT", body: jsonBody(changes) }));
  const deleteExam = (id) => mutate(() => apiRequest(`/exams/${id}`, { method: "DELETE" }));

  const updateAvailability = (day, hours) => {
    setState((current) => ({ ...current, availability: current.availability.map((item) => item.day === day ? { ...item, hours } : item) }));
    setError("");
    const previous = availabilityQueues.current.get(day) ?? Promise.resolve();
    const next = previous.catch(() => {}).then(() => apiRequest(`/availability/${day}`, { method: "PUT", body: jsonBody({ hours }) }));
    availabilityQueues.current.set(day, next);
    return next.catch((requestError) => {
      setError(requestError.message || "Could not save available study hours to MySQL.");
    }).finally(() => {
      if (availabilityQueues.current.get(day) === next) availabilityQueues.current.delete(day);
    });
  };

  const createSchedule = async () => {
    const generated = generateSchedule(state.tasks, state.availability, state.subjects, state.sessions);
    return mutate(async () => {
      const savedSessions = await apiRequest("/study-sessions/generate", { method: "POST", body: jsonBody({ sessions: generated.sessions }) });
      return { ...generated, sessions: savedSessions };
    });
  };

  const updateSessionStatus = (sessionId, status, actualMinutes) => mutate(() => apiRequest(`/schedule/sessions/${sessionId}`, {
    method: "PATCH",
    body: jsonBody({ status, ...(actualMinutes === undefined ? {} : { actualMinutes }) }),
  }));
  const rescheduleMissedSessions = () => mutate(() => apiRequest("/schedule/reschedule-missed", { method: "POST", body: jsonBody({}) }));

  const value = {
    ...state,
    loading,
    error,
    refresh,
    addSubject,
    updateSubject,
    deleteSubject,
    addTopic,
    toggleTopic,
    deleteTopic,
    addTask,
    updateTask,
    deleteTask,
    addExam,
    updateExam,
    deleteExam,
    updateAvailability,
    createSchedule,
    updateSessionStatus,
    rescheduleMissedSessions,
  };

  return <PlannerContext.Provider value={value}>{children}</PlannerContext.Provider>;
}
