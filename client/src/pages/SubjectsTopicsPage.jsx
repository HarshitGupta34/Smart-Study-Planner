import { useState } from "react";
import { usePlanner } from "../context/usePlanner.js";

const palette = ["subject-blue", "subject-pink", "subject-yellow", "subject-green"];

export default function SubjectsTopicsPage() {
  const { subjects, addSubject, toggleTopic } = usePlanner();
  const [selectedId, setSelectedId] = useState(subjects[0]?.id ?? "");
  const [name, setName] = useState("");
  const [difficulty, setDifficulty] = useState("Medium");
  const [topicNames, setTopicNames] = useState("");
  const [message, setMessage] = useState("");
  const selected = subjects.find((subject) => subject.id === selectedId) ?? subjects[0];

  const submit = (event) => {
    event.preventDefault();
    if (!name.trim()) { setMessage("Enter a subject name."); return; }
    if (subjects.some((subject) => subject.name.trim().toLowerCase() === name.trim().toLowerCase())) { setMessage("That subject already exists."); return; }
    const added = addSubject({ name, difficulty, topicNames: topicNames.split(",") });
    setSelectedId(added.id);
    setName(""); setTopicNames(""); setMessage("Subject added.");
  };

  return <>
    <div className="page-heading"><div><h1>Subjects &amp; Topics</h1><p>Organise what you study, topic by topic.</p></div><a className="primary-button button-link" href="#add-subject">＋ New Subject</a></div>
    <div className="subjects-layout">
      <section className="subject-grid" aria-label="Your subjects">
        {subjects.map((subject, index) => {
          const completed = subject.topics.filter((entry) => entry.status === "done").length;
          const percent = subject.topics.length ? Math.round(completed / subject.topics.length * 100) : 0;
          return <button type="button" className={`subject-card ${palette[index % palette.length]}${selected?.id === subject.id ? " subject-selected" : ""}`} key={subject.id} onClick={() => setSelectedId(subject.id)} aria-pressed={selected?.id === subject.id}>
            <span className="subject-card-heading"><strong>{subject.name}</strong><span className="difficulty-pill">{subject.difficulty}</span></span>
            <span className="subject-progress-copy">{completed} of {subject.topics.length} topics done</span>
            <span className="progress-track"><span style={{ width: `${percent}%` }} /></span>
          </button>;
        })}
      </section>

      <aside className="subjects-aside">
        <section className="panel form-panel" id="add-subject">
          <h2>✚ Add Subject</h2>
          <form onSubmit={submit}>
            <label>Subject name<input value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. Operating Systems" maxLength={60} /></label>
            <label>Difficulty<select value={difficulty} onChange={(event) => setDifficulty(event.target.value)}><option>Easy</option><option>Medium</option><option>Hard</option></select></label>
            <label>Topics <span className="label-hint">(comma-separated, optional)</span><input value={topicNames} onChange={(event) => setTopicNames(event.target.value)} placeholder="Processes, Memory, Files" maxLength={180} /></label>
            {message && <p className="inline-message" role="status">{message}</p>}
            <button className="primary-button" type="submit">Save Subject</button>
          </form>
        </section>

        <section className="panel topics-panel">
          <h2>📚 Topics{selected ? ` · ${selected.name}` : ""}</h2>
          {selected?.topics.length ? <div className="topic-list">{selected.topics.map((entry) => <label className="topic-row" key={entry.id}>
            <input type="checkbox" checked={entry.status === "done"} onChange={() => toggleTopic(selected.id, entry.id)} />
            <span className={entry.status === "done" ? "task-done" : ""}>{entry.title}</span>
            <span className={`topic-status ${entry.status}`}>{entry.status === "done" ? "Done" : entry.status === "in-progress" ? "In progress" : "Pending"}</span>
          </label>)}</div> : <div className="empty-state compact"><strong>No topics yet</strong><span>Add comma-separated topics with a new subject.</span></div>}
        </section>
      </aside>
    </div>
  </>;
}
