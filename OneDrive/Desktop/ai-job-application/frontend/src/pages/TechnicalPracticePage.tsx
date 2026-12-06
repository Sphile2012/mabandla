import { useState } from 'react';
import { CheckCircle2, Code2, ExternalLink, Lightbulb, RotateCcw } from 'lucide-react';

const assessmentQuestions = [
  {
    question: 'In JavaScript, what does declaring an object with const prevent?',
    options: [
      'Changing any property on the object',
      'Reassigning the variable to a different object',
      'Reading properties from the object'
    ],
    answer: 1,
    explanation: 'const prevents reassignment of the variable, but object properties can still be changed.'
  },
  {
    question: 'Which SQL clause filters rows before they are grouped?',
    options: ['HAVING', 'ORDER BY', 'WHERE'],
    answer: 2,
    explanation: 'WHERE filters individual rows before GROUP BY; HAVING filters the grouped results.'
  },
  {
    question: 'What does HTTP status 403 generally mean?',
    options: [
      'The request has no valid authentication',
      'The request was accepted for processing',
      'The server understood the request but access is forbidden'
    ],
    answer: 2,
    explanation: '403 means the server understood the request but refuses access. 401 is typically used when authentication is missing or invalid.'
  }
];

const codingChallenges = [
  {
    id: 'sum-array',
    title: 'Sum an array',
    level: 'Beginner',
    topic: 'Arrays',
    prompt: 'Write sumNumbers(values) to return the sum of all numbers in the array. An empty array should return 0.',
    starterCode: 'function sumNumbers(values) {\n  // Return the sum of the numbers.\n}',
    sample: 'sumNumbers([3, -1, 4]) → 6\nsumNumbers([]) → 0',
    hint: 'An array reduction can keep a running total. Give it an initial value of 0.',
    solution: 'function sumNumbers(values) {\n  return values.reduce((total, value) => total + value, 0);\n}'
  },
  {
    id: 'first-unique',
    title: 'First unique character',
    level: 'Intermediate',
    topic: 'Strings',
    prompt: 'Write firstUniqueCharacter(text) to return the first character that occurs once, or null if every character repeats.',
    starterCode: 'function firstUniqueCharacter(text) {\n  // Return the first non-repeating character, or null.\n}',
    sample: "firstUniqueCharacter('swiss') → 'w'\nfirstUniqueCharacter('aabb') → null",
    hint: 'Count each character first, then scan the original string in order.',
    solution: 'function firstUniqueCharacter(text) {\n  const counts = new Map();\n  for (const character of text) {\n    counts.set(character, (counts.get(character) || 0) + 1);\n  }\n  return [...text].find(character => counts.get(character) === 1) ?? null;\n}'
  },
  {
    id: 'two-sum',
    title: 'Find a pair',
    level: 'Intermediate',
    topic: 'Arrays & maps',
    prompt: 'Write twoSum(values, target) to return the indices of two different values that add up to target. Assume exactly one pair exists.',
    starterCode: 'function twoSum(values, target) {\n  // Return a pair of indices.\n}',
    sample: 'twoSum([2, 7, 11, 15], 9) → [0, 1]\ntwoSum([3, 2, 4], 6) → [1, 2]',
    hint: 'As you scan the values, store numbers you have seen and their indices in a Map.',
    solution: 'function twoSum(values, target) {\n  const seen = new Map();\n  for (let index = 0; index < values.length; index += 1) {\n    const needed = target - values[index];\n    if (seen.has(needed)) return [seen.get(needed), index];\n    seen.set(values[index], index);\n  }\n  return [];\n}'
  }
];

const practiceResources = [
  { name: 'HackerRank', url: 'https://www.hackerrank.com/domains/tutorials/10-days-of-javascript', description: 'Guided programming exercises' },
  { name: 'LeetCode', url: 'https://leetcode.com/problemset/', description: 'Interview-style coding problems' },
  { name: 'Codewars', url: 'https://www.codewars.com/', description: 'Short coding kata in many languages' }
];

export default function TechnicalPracticePage() {
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [assessmentScore, setAssessmentScore] = useState<number | null>(null);
  const [challengeId, setChallengeId] = useState(codingChallenges[0].id);
  const [code, setCode] = useState(codingChallenges[0].starterCode);
  const [showHint, setShowHint] = useState(false);
  const [showSolution, setShowSolution] = useState(false);
  const [reviewedChallenges, setReviewedChallenges] = useState<string[]>([]);

  const challenge = codingChallenges.find(item => item.id === challengeId) || codingChallenges[0];
  const assessmentComplete = assessmentQuestions.every((_, index) => answers[index] !== undefined);

  function chooseChallenge(id: string) {
    const nextChallenge = codingChallenges.find(item => item.id === id);
    if (!nextChallenge) return;
    setChallengeId(id);
    setCode(nextChallenge.starterCode);
    setShowHint(false);
    setShowSolution(false);
  }

  function submitAssessment() {
    if (!assessmentComplete) return;
    setAssessmentScore(assessmentQuestions.reduce(
      (score, question, index) => score + (answers[index] === question.answer ? 1 : 0),
      0
    ));
  }

  function resetAssessment() {
    setAnswers({});
    setAssessmentScore(null);
  }

  function markChallengeReviewed() {
    setReviewedChallenges(current => current.includes(challenge.id) ? current : [...current, challenge.id]);
  }

  return (
    <div className="stack">
      <header className="page-header">
        <div>
          <h1>Technical assessments &amp; CodeBytes practice</h1>
          <p className="muted">Build confidence with a short technical quiz and bite-sized coding challenges. Practice honestly, then check your work against the examples.</p>
        </div>
      </header>

      <section className="card stack" aria-labelledby="assessment-title">
        <div className="row-between">
          <div>
            <h2 id="assessment-title">Technical assessment warm-up</h2>
            <p className="muted">Three multiple-choice questions covering JavaScript, SQL, and web fundamentals.</p>
          </div>
          {assessmentScore !== null && <span className="badge primary">Score: {assessmentScore}/{assessmentQuestions.length}</span>}
        </div>

        {assessmentQuestions.map((item, questionIndex) => (
          <fieldset className="assessment-question" key={item.question}>
            <legend><strong>{questionIndex + 1}. {item.question}</strong></legend>
            <div className="stack-sm">
              {item.options.map((option, optionIndex) => (
                <label className="checkline" key={option}>
                  <input
                    type="radio"
                    name={`technical-question-${questionIndex}`}
                    value={optionIndex}
                    checked={answers[questionIndex] === optionIndex}
                    onChange={() => {
                      setAnswers(current => ({ ...current, [questionIndex]: optionIndex }));
                      setAssessmentScore(null);
                    }}
                  />
                  <span>{option}</span>
                </label>
              ))}
            </div>
            {assessmentScore !== null && (
              <p className={answers[questionIndex] === item.answer ? 'success' : 'warning'} role="status">
                {answers[questionIndex] === item.answer ? 'Correct. ' : 'Review: '}{item.explanation}
              </p>
            )}
          </fieldset>
        ))}

        <div className="row">
          <button type="button" onClick={submitAssessment} disabled={!assessmentComplete}>
            <CheckCircle2 size={16} /> Check answers
          </button>
          <button type="button" className="secondary" onClick={resetAssessment}>
            <RotateCcw size={15} /> Reset quiz
          </button>
        </div>
      </section>

      <section className="card stack" aria-labelledby="coding-practice-title">
        <div className="row-between">
          <div>
            <h2 id="coding-practice-title"><Code2 size={20} /> CodeBytes coding drills</h2>
            <p className="muted">Write a solution, reason through the sample cases, then compare with the reference. This page does not run or upload your code.</p>
          </div>
          <span className="badge success">{reviewedChallenges.length}/{codingChallenges.length} reviewed</span>
        </div>

        <div className="grid2">
          <div className="field">
            <label htmlFor="coding-challenge">Choose a challenge</label>
            <select id="coding-challenge" value={challengeId} onChange={event => chooseChallenge(event.target.value)}>
              {codingChallenges.map(item => (
                <option key={item.id} value={item.id}>{item.title} · {item.level}</option>
              ))}
            </select>
          </div>
          <div className="list-item stack-sm">
            <div className="row"><span className="badge primary">{challenge.level}</span><span className="badge">{challenge.topic}</span></div>
            <strong>{challenge.title}</strong>
            <p>{challenge.prompt}</p>
            <div><strong>Try these cases</strong><pre className="code-sample">{challenge.sample}</pre></div>
          </div>
        </div>

        <div className="field">
          <label htmlFor="coding-answer">Your JavaScript solution</label>
          <textarea
            id="coding-answer"
            className="code-editor"
            value={code}
            onChange={event => setCode(event.target.value)}
            rows={10}
            spellCheck={false}
            autoCapitalize="off"
            autoCorrect="off"
          />
          <small className="muted">Your draft stays in this page only. Copy it to a coding playground if you want to run it.</small>
        </div>

        <div className="row">
          <button type="button" className="secondary" onClick={() => setShowHint(current => !current)}>
            <Lightbulb size={15} /> {showHint ? 'Hide hint' : 'Show hint'}
          </button>
          <button type="button" className="secondary" onClick={() => setShowSolution(current => !current)}>
            {showSolution ? 'Hide reference solution' : 'Reveal reference solution'}
          </button>
          <button type="button" onClick={markChallengeReviewed} disabled={reviewedChallenges.includes(challenge.id)}>
            <CheckCircle2 size={15} /> {reviewedChallenges.includes(challenge.id) ? 'Reviewed' : 'Mark reviewed'}
          </button>
        </div>

        {showHint && <div className="info" role="note"><strong>Hint:</strong> {challenge.hint}</div>}
        {showSolution && <pre className="code-sample" aria-label="Reference solution">{challenge.solution}</pre>}
      </section>

      <section className="card stack" aria-labelledby="practice-resources-title">
        <div>
          <h2 id="practice-resources-title">More coding practice</h2>
          <p className="muted">These independent sites offer additional exercises. Their accounts and activity are managed on their own platforms.</p>
        </div>
        <div className="row">
          {practiceResources.map(resource => (
            <a key={resource.name} className="btn secondary" href={resource.url} target="_blank" rel="noopener noreferrer" aria-label={`${resource.description} on ${resource.name}`}>
              {resource.name} <ExternalLink size={14} />
            </a>
          ))}
        </div>
      </section>
    </div>
  );
}
