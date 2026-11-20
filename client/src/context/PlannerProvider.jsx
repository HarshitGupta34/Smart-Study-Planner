import { useEffect, useState } from "react";
import PlannerContext from "./PlannerContext.js";
import { createDemoData } from "../data/demoData.js";
import { readPlannerState, writePlannerState } from "../utils/localStorage.js";
import { generateSchedule } from "../utils/scheduleGenerator.js";

function createInitialState() {
  const saved = readPlannerState();
  if (saved?.subjects && saved?.tasks && saved?.exams && saved?.availability && saved?.sessions) {
    const demo = createDemoData();
    return {
      ...saved,
      demoMetrics: saved.demoMetrics ?? demo.demoMetrics,
      generatedSchedule: saved.generatedSchedule ?? generateSchedule(saved.tasks, saved.availability, saved.subjects),
    };
  }
  const demo = createDemoData();
  return { ...demo, generatedSchedule: generateSchedule(demo.tasks, demo.availability, demo.subjects) };
}

export function PlannerProvider({ children }) {
  const [state, setState] = useState(createInitialState);
  useEffect(() => writePlannerState(state), [state]);
  const update = (updater) => setState((current) => updater(current));

  const addSubject = ({ name, difficulty, topicNames = [] }) => {
    const subject = {
      id: crypto.randomUUID(), name: name.trim(), difficulty,
      topics: topicNames.map((title) => ({ id: crypto.randomUUID(), title: title.trim(), status: "pending" })).filter((entry) => entry.title),
    };
    update((current) => ({ ...current, subjects: [...current.subjects, subject] }));
    return subject;
  };

  const toggleTopic = (subjectId, topicId) => update((current) => ({
    ...current,
    subjects: current.subjects.map((subject) => subject.id !== subjectId ? subject : {
      ...subject,
      topics: subject.topics.map((entry) => entry.id !== topicId ? entry : { ...entry, status: entry.status === "done" ? "pending" : "done" }),
    }),
  }));

  const addTask = (task) => update((current) => ({ ...current, tasks: [{ id: crypto.randomUUID(), createdAt: new Date().toISOString(), status: "Pending", ...task }, ...current.tasks] }));
  const updateTask = (taskId, changes) => update((current) => ({ ...current, tasks: current.tasks.map((task) => task.id === taskId ? { ...task, ...changes } : task) }));
  const addExam = (exam) => update((current) => ({ ...current, exams: [{ id: crypto.randomUUID(), ...exam }, ...current.exams] }));
  const updateAvailability = (day, hours) => update((current) => ({ ...current, availability: current.availability.map((slot) => slot.day === day ? { ...slot, hours } : slot) }));
  const completeSession = (sessionId) => update((current) => ({
    ...current,
    generatedSchedule: current.generatedSchedule ? {
      ...current.generatedSchedule,
      sessions: current.generatedSchedule.sessions.map((session) => session.id === sessionId ? { ...session, status: session.status === "completed" ? "planned" : "completed" } : session),
    } : current.generatedSchedule,
  }));
  const createSchedule = () => {
    const generated = generateSchedule(state.tasks, state.availability, state.subjects);
    update((current) => ({ ...current, generatedSchedule: generated }));
    return generated;
  };

  const value = { ...state, addSubject, toggleTopic, addTask, updateTask, addExam, updateAvailability, completeSession, createSchedule };
  return <PlannerContext.Provider value={value}>{children}</PlannerContext.Provider>;
}
