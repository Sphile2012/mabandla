import { useState } from 'react';

export default function SkillsPage() {
  const [plan, setPlan] = useState<string[]>(() => {
    try { return JSON.parse(localStorage.getItem('talentra-learning-plan') || '[]'); }
    catch { return []; }
  });
  const [dismissed, setDismissed] = useState<string[]>(() => {
    try { return JSON.parse(localStorage.getItem('talentra-dismissed-skills') || '[]'); }
    catch { return []; }
  });

  function savePlan(skill: string) {
    const next = plan.includes(skill) ? plan : [...plan, skill];
    setPlan(next);
    localStorage.setItem('talentra-learning-plan', JSON.stringify(next));
  }

  function dismissSkill(skill: string) {
    const next = dismissed.includes(skill) ? dismissed : [...dismissed, skill];
    setDismissed(next);
    localStorage.setItem('talentra-dismissed-skills', JSON.stringify(next));
  }

  const gaps = [
    { skill: 'SQL (basic)', demand: 'Requested in 2 saved/matched roles', suggestion: 'Complete an intro SQL course and practice queries on a sample dataset.', resources: ['freeCodeCamp SQL', 'W3Schools SQL', 'Kaggle datasets for practice'] },
    { skill: 'Git & collaboration', demand: 'Common in junior developer roles', suggestion: 'Practice branching, pull requests, and code reviews on a small project.', resources: ['GitHub Skills', 'Pro Git (book)'] },
  ];
  const strengths = ['React', 'JavaScript', 'HTML/CSS', 'Communication', 'Customer support experience'];

  return (
    <div className="stack">
      <div className="page-header">
        <div>
          <h1>Skills & career development</h1>
          <p className="muted">Identify skills commonly requested in your target roles, compare with your confirmed profile, and get learning/resource suggestions. Suggestions are guidance — you choose what to pursue.</p>
        </div>
      </div>

      <div className="grid2">
        <div className="card stack">
          <h2>Potential skill gaps (based on target roles)</h2>
          <div className="list">
            {gaps.filter(g => !dismissed.includes(g.skill)).map(g => (
              <div key={g.skill} className="list-item stack-sm">
                <div className="row-between"><strong>{g.skill}</strong><span className="badge warning">Opportunity</span></div>
                <div className="muted">{g.demand}</div>
                <div><strong>Suggestion:</strong> {g.suggestion}</div>
                <div><strong>Resources:</strong> {g.resources.join(' · ')}</div>
                <div className="row"><button className="secondary" onClick={() => savePlan(g.skill)}>{plan.includes(g.skill) ? 'Saved to plan' : 'Save to plan'}</button><button className="ghost" onClick={() => dismissSkill(g.skill)}>Not relevant</button></div>
              </div>
            ))}
          </div>
        </div>

        <div className="stack">
          <div className="card stack">
            <h2>Strengths from your confirmed profile</h2>
            <div className="row">{strengths.map(s => <span key={s} className="badge success">{s}</span>)}</div>
            <p className="muted">These skills appear in your profile/CV. Keep them accurate and supported by real experience.</p>
          </div>
          <div className="card stack">
            <h2>Portfolio project ideas</h2>
            <ul style={{ margin: 0, paddingLeft: 18 }}>
              <li>Build a small dashboard that loads and visualises a CSV dataset (shows SQL/data thinking).</li>
              <li>Create a responsive React app with accessible forms and API integration.</li>
              <li>Document a project README with setup steps and screenshots for employers.</li>
            </ul>
          </div>
          <div className="card stack">
            <h2>Professional development</h2>
            <p className="muted">Consider certifications or short courses only where they genuinely support your goals and the roles you target. The platform should not overstate outcomes.</p>
          </div>
        </div>
      </div>
    </div>
  );
}
