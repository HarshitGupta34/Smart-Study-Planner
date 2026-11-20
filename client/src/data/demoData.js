const localDateString = (date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

export const dateFromToday = (offset = 0) => {
  const date = new Date();
  date.setHours(12, 0, 0, 0);
  date.setDate(date.getDate() + offset);
  return localDateString(date);
};

export const weekdays = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

const topic = (title, status = "pending") => ({
  id: crypto.randomUUID(),
  title,
  status,
});

export function createDemoData() {
  const subjects = [
    { name: "Data Structures", difficulty: "Hard", topics: [topic("Arrays & Strings", "done"), topic("Linked Lists", "in-progress"), topic("Stacks & Queues"), topic("Trees")] },
    { name: "DBMS", difficulty: "Medium", topics: [topic("Normalization", "done"), topic("SQL Queries", "done"), topic("Transactions", "in-progress"), topic("Indexing")] },
    { name: "Java Programming", difficulty: "Medium", topics: [topic("OOP Concepts", "done"), topic("Collections", "done"), topic("Exception Handling", "in-progress"), topic("File I/O")] },
    { name: "Computer Networks", difficulty: "Hard", topics: [topic("OSI Model", "done"), topic("TCP/IP"), topic("Routing"), topic("Network Security")] },
    { name: "Discrete Mathematics", difficulty: "Hard", topics: [topic("Set Theory", "done"), topic("Logic", "done"), topic("Graph Theory"), topic("Combinatorics")] },
    { name: "Communication Skills", difficulty: "Easy", topics: [topic("Presentation Skills", "done"), topic("Business Writing", "done"), topic("Listening"), topic("Group Discussion")] },
    { name: "Operating Systems", difficulty: "Medium", topics: [topic("Processes", "done"), topic("Memory Management", "in-progress"), topic("Scheduling"), topic("File Systems")] },
    { name: "Web Technologies", difficulty: "Easy", topics: [topic("HTML & CSS", "done"), topic("JavaScript", "done"), topic("React Basics", "done"), topic("HTTP & APIs")] },
  ].map((subject) => ({ id: crypto.randomUUID(), ...subject }));

  const subjectId = (name) => subjects.find((subject) => subject.name === name)?.id;
  const tasks = [
    { title: "DBMS assignment 2", subject: "DBMS", dueIn: 0, priority: "High", estimatedMinutes: 90, status: "Pending" },
    { title: "Java quiz prep", subject: "Java Programming", dueIn: 1, priority: "Medium", estimatedMinutes: 60, status: "In progress" },
    { title: "CN lab record", subject: "Computer Networks", dueIn: 3, priority: "Medium", estimatedMinutes: 120, status: "Pending" },
    { title: "Linked list problems", subject: "Data Structures", dueIn: 4, priority: "High", estimatedMinutes: 90, status: "Pending" },
    { title: "Maths worksheet 4", subject: "Discrete Mathematics", dueIn: 6, priority: "Low", estimatedMinutes: 45, status: "Pending" },
    { title: "Communication skills essay", subject: "Communication Skills", dueIn: 8, priority: "Low", estimatedMinutes: 60, status: "Completed" },
    { title: "OS process notes", subject: "Operating Systems", dueIn: 9, priority: "Medium", estimatedMinutes: 75, status: "Pending" },
  ].map((task) => ({
    id: crypto.randomUUID(),
    subjectId: subjectId(task.subject),
    ...task,
    dueDate: dateFromToday(task.dueIn),
    createdAt: new Date().toISOString(),
  }));

  const exams = [
    { id: crypto.randomUUID(), title: "Data Structures", subjectId: subjectId("Data Structures"), date: dateFromToday(1) },
    { id: crypto.randomUUID(), title: "DBMS", subjectId: subjectId("DBMS"), date: dateFromToday(4) },
    { id: crypto.randomUUID(), title: "Computer Networks", subjectId: subjectId("Computer Networks"), date: dateFromToday(9) },
  ];

  const availability = [2.5, 2.5, 2, 3.25, 2.5, 4, 1.75].map((hours, day) => ({ day, hours }));
  const weeklyMinutes = [150, 180, 90, 192, 168, 240, 72];
  const sessions = Array.from({ length: 7 }, (_, index) => {
    const date = dateFromToday(index - 6);
    const firstSubject = subjects[index % subjects.length];
    const secondSubject = subjects[(index + 1) % subjects.length];
    const firstBlock = Math.round(weeklyMinutes[index] * 0.55);
    return [
      { id: crypto.randomUUID(), subjectId: firstSubject.id, title: ["Topic review", "Practice questions", "Lecture notes", "Revision session", "Problem set", "Weekly recap", "Flashcards"][index], date, startMinute: 9 * 60, durationMinutes: firstBlock, status: "completed" },
      { id: crypto.randomUUID(), subjectId: secondSubject.id, title: ["Quick recap", "Concept review", "Past paper", "Study notes", "Recall practice", "Chapter review", "Quiz prep"][index], date, startMinute: 11 * 60, durationMinutes: weeklyMinutes[index] - firstBlock, status: "completed" },
    ];
  }).flat();

  return {
    subjects,
    tasks,
    exams,
    availability,
    sessions,
    demoMetrics: { priorCompletedTasks: 23, priorTaskCount: 24, onTimePercent: 82, dayStreak: 6 },
    generatedSchedule: null,
  };
}
