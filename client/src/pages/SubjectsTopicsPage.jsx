import { useState } from "react";
import { usePlanner } from "../context/usePlanner.js";

const palette = ["subject-blue", "subject-pink", "subject-yellow", "subject-green"];

export default function SubjectsTopicsPage() {
  const { subjects, addSubject, updateSubject, deleteSubject, addTopic, toggleTopic, deleteTopic, loading } = usePlanner();
  const [selectedId, setSelectedId] = useState(subjects[0]?.id ?? "");
  const [name, setName] = useState("");
  const [difficulty, setDifficulty] = useState("Medium");
  const [topicNames, setTopicNames] = useState("");
  const [topicTitle, setTopicTitle] = useState("");
  const [editingSubjectId, setEditingSubjectId] = useState("");
  const [message, setMessage] = useState("");
  const selected = subjects.find((subject) => subject.id === selectedId) ?? subjects[0];

  const submitSubject = async (event) => {
    event.preventDefault();
    setMessage("");
    if (!name.trim()) { setMessage("Enter a subject name."); return; }
    if (subjects.some((subject) => subject.name.trim().toLowerCase() === name.trim().toLowerCase() && subject.id !== editingSubjectId)) {
      setMessage("That subject already exists."); return;
    }
    try {
      if (editingSubjectId) {
        await updateSubject(editingSubjectId, { name: name.trim(), difficulty });
        setMessage("Subject updated in MySQL.");
      } else {
        const added = await addSubject({ name, difficulty, topicNames: topicNames.split(",").map((entry) => entry.trim()).filter(Boolean) });
        setSelectedId(added.id);
        setMessage("Subject saved to MySQL.");
      }
      setName(""); setTopicNames(""); setEditingSubjectId("");
    } catch (requestError) { setMessage(requestError.message); }
  };

  const editSubject = () => {
    if (!selected) return;
    setEditingSubjectId(selected.id); setName(selected.name); setDifficulty(selected.difficulty); setTopicNames(""); setMessage("");
    document.getElementById("add-subject")?.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  const removeSubject = async () => {
    if (!selected || !window.confirm(`Delete ${selected.name}? Records that still use it will prevent deletion.`)) return;
    try {
      await deleteSubject(selected.id);
      const next = subjects.find((subject) => subject.id !== selected.id);
      setSelectedId(next?.id ?? ""); setMessage("Subject deleted from MySQL.");
    } catch (requestError) { setMessage(requestError.message); }
  };

  const submitTopic = async (event) => {
    event.preventDefault();
    if (!selected) { setMessage("Create a subject before adding topics."); return; }
    if (!topicTitle.trim()) { setMessage("Enter a topic name."); return; }
    try {
      await addTopic(selected.id, { title: topicTitle.trim() });
      setTopicTitle(""); setMessage("Topic saved to MySQL.");
    } catch (requestError) { setMessage(requestError.message); }
  };

  const changeTopic = async (topic) => {
    try { await toggleTopic(selected.id, topic.id); }
    catch (requestError) { setMessage(requestError.message); }
  };

  const removeTopic = async (topic) => {
    if (!window.confirm(`Delete topic “${topic.title}”?`)) return;
    try { await deleteTopic(selected.id, topic.id); setMessage("Topic deleted from MySQL."); }
    catch (requestError) { setMessage(requestError.message); }
  };

  return <>
    <div className="page-heading"><div><h1>Subjects &amp; Topics</h1><p>Organise what you study, topic by topic.</p></div><a className="primary-button button-link" href="#add-subject">+ New Subject</a></div>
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
        {!loading && !subjects.length && <div className="empty-state subjects-empty"><strong>No subjects in MySQL yet.</strong><span>Add your first subject to begin organizing topics.</span></div>}
      </section>

      <aside className="subjects-aside">
        <section className="panel form-panel" id="add-subject">
          <h2>{editingSubjectId ? "Edit Subject" : "+ Add Subject"}</h2>
          <form onSubmit={submitSubject}>
            <label>Subject name<input value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. Operating Systems" maxLength={60} /></label>
            <label>Difficulty<select value={difficulty} onChange={(event) => setDifficulty(event.target.value)}><option>Easy</option><option>Medium</option><option>Hard</option></select></label>
            {!editingSubjectId && <label>Topics <span className="label-hint">(comma-separated, optional)</span><input value={topicNames} onChange={(event) => setTopicNames(event.target.value)} placeholder="Processes, Memory, Files" maxLength={600} /></label>}
            {message && <p className="inline-message" role="status">{message}</p>}
            <div className="inline-actions"><button className="primary-button" type="submit" disabled={loading}>{editingSubjectId ? "Save Changes" : "Save Subject"}</button>{editingSubjectId && <button className="quiet-button" type="button" onClick={() => { setEditingSubjectId(""); setName(""); setMessage(""); }}>Cancel</button>}</div>
          </form>
        </section>

        <section className="panel topics-panel">
          <div className="panel-title-row"><h2>Topics{selected ? ` · ${selected.name}` : ""}</h2>{selected && <div className="inline-actions"><button type="button" className="quiet-button" onClick={editSubject}>Edit subject</button><button type="button" className="danger-button" onClick={removeSubject}>Delete</button></div>}</div>
          {selected?.topics.length ? <div className="topic-list">{selected.topics.map((topic) => <div className="topic-row" key={topic.id}>
            <input type="checkbox" checked={topic.status === "done"} onChange={() => changeTopic(topic)} aria-label={`Mark ${topic.title} ${topic.status === "done" ? "pending" : "done"}`} />
            <span className={topic.status === "done" ? "task-done" : ""}>{topic.title}</span>
            <span className={`topic-status ${topic.status}`}>{topic.status === "done" ? "Done" : topic.status === "in-progress" ? "In progress" : "Pending"}</span>
            <button type="button" className="icon-danger" aria-label={`Delete ${topic.title}`} onClick={() => removeTopic(topic)}>×</button>
          </div>)}</div> : <div className="empty-state compact"><strong>{selected ? "No topics yet" : "Select or create a subject"}</strong><span>{selected ? "Add the first topic below." : "Create a subject to start."}</span></div>}
          {selected && <form className="add-topic-form" onSubmit={submitTopic}><label className="sr-only" htmlFor="new-topic-title">New topic name</label><input id="new-topic-title" value={topicTitle} onChange={(event) => setTopicTitle(event.target.value)} placeholder="Add a topic" maxLength={120} /><button className="primary-button" type="submit" disabled={loading}>Add Topic</button></form>}
        </section>
      </aside>
    </div>
  </>;
}
