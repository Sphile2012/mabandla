import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CameraOff, CheckCircle2, ExternalLink, MessageSquare, Mic, MicOff, RotateCcw, Send, Sparkles, Volume2 } from 'lucide-react';
import api from '../lib/api';
import type { JobListing } from '../types';
import { getVerifiedJobs } from '../services/jobService';
import { getApiError } from '../utils/apiError';

interface InterviewQuestion {
  question: string;
  stage: string;
  stageIndex: number;
  totalStages: number;
}

interface InterviewFeedback {
  score: number;
  strengths: string[];
  improvements: string[];
}

interface SpeechRecognitionResult {
  readonly 0: { transcript: string };
  readonly length: number;
}

interface SpeechRecognitionResultList {
  readonly [index: number]: SpeechRecognitionResult;
  readonly length: number;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((event: { results: SpeechRecognitionResultList }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionLike;

function getSpeechRecognitionConstructor(): SpeechRecognitionConstructor | null {
  const browserWindow = window as Window & {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  return browserWindow.SpeechRecognition || browserWindow.webkitSpeechRecognition || null;
}

export default function InterviewPrepPage() {
  const [searchParams] = useSearchParams();
  const requestedJobId = searchParams.get('jobId') || '';
  const [jobs, setJobs] = useState<JobListing[]>([]);
  const [jobId, setJobId] = useState(requestedJobId);
  const [rolePosition, setRolePosition] = useState(searchParams.get('role') || '');
  const [question, setQuestion] = useState<InterviewQuestion | null>(null);
  const [answer, setAnswer] = useState('');
  const [feedback, setFeedback] = useState<InterviewFeedback | null>(null);
  const [feedbackStage, setFeedbackStage] = useState('');
  const [consent, setConsent] = useState(false);
  const [interviewMode, setInterviewMode] = useState<'structured' | 'micro1'>('micro1');
  const [autoReadQuestions, setAutoReadQuestions] = useState(true);
  const [listening, setListening] = useState(false);
  const [voiceError, setVoiceError] = useState('');
  const [loadingJobs, setLoadingJobs] = useState(true);
  const [working, setWorking] = useState(false);
  const [complete, setComplete] = useState(false);
  const [error, setError] = useState('');
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  useEffect(() => {
    getVerifiedJobs()
      .then(verifiedJobs => {
        setJobs(verifiedJobs);
        const selected = verifiedJobs.some(job => job.id === requestedJobId)
          ? requestedJobId
          : '';
        setJobId(selected);
        const selectedJob = verifiedJobs.find(job => job.id === selected);
        if (selectedJob) setRolePosition(current => current || selectedJob.title);
      })
      .catch(loadError => setError(getApiError(loadError, 'Could not load verified jobs.')))
      .finally(() => setLoadingJobs(false));
  }, [requestedJobId]);

  useEffect(() => {
    if (!question || !autoReadQuestions || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(new SpeechSynthesisUtterance(question.question));
    return () => window.speechSynthesis.cancel();
  }, [question, autoReadQuestions]);

  useEffect(() => () => {
    recognitionRef.current?.stop();
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
  }, []);

  function startVoiceAnswer() {
    const SpeechRecognition = getSpeechRecognitionConstructor();
    if (!SpeechRecognition) {
      setVoiceError('Voice input is not supported in this browser. You can type your answer instead.');
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = navigator.language || 'en-US';
    recognition.interimResults = true;
    recognition.continuous = true;
    recognition.onresult = event => {
      const transcript: string[] = [];
      for (let index = 0; index < event.results.length; index += 1) {
        transcript.push(event.results[index][0].transcript);
      }
      setAnswer(transcript.join(' ').trim());
    };
    recognition.onerror = event => {
      setListening(false);
      setVoiceError(`Voice input could not continue (${event.error}). You can type your answer instead.`);
    };
    recognition.onend = () => {
      setListening(false);
      recognitionRef.current = null;
    };

    try {
      setVoiceError('');
      recognitionRef.current = recognition;
      recognition.start();
      setListening(true);
    } catch {
      recognitionRef.current = null;
      setListening(false);
      setVoiceError('Could not start voice input. Check your microphone permission or type your answer instead.');
    }
  }

  function toggleVoiceAnswer() {
    if (listening) {
      recognitionRef.current?.stop();
    } else {
      startVoiceAnswer();
    }
  }

  async function startInterview() {
    if (!rolePosition.trim() || !consent) return;
    setWorking(true);
    setError('');
    setFeedback(null);
    setComplete(false);
    setAnswer('');
    try {
      const response = await api.post('/api/ai/interview', {
        rolePosition: rolePosition.trim(),
        interviewMode,
        ...(jobId ? { jobId } : {})
      });
      setQuestion(response.data.data);
    } catch (startError) {
      setError(getApiError(startError, 'Could not start this interview practice.'));
    } finally {
      setWorking(false);
    }
  }

  async function submitAnswer() {
    if (!question || !answer.trim() || !consent || !rolePosition.trim()) return;
    recognitionRef.current?.stop();
    setWorking(true);
    setError('');
    try {
      const response = await api.post('/api/ai/interview', {
        rolePosition: rolePosition.trim(),
        interviewMode,
        ...(jobId ? { jobId } : {}),
        stageIndex: question.stageIndex,
        currentQuestion: question.question,
        answer: answer.trim(),
        consentAiFeedback: consent
      });
      const result = response.data.data;
      setFeedback(result.feedback);
      setFeedbackStage(question.stage);
      setAnswer('');
      if (result.nextQuestion && result.nextStage) {
        setQuestion({
          question: result.nextQuestion,
          stage: result.nextStage,
          stageIndex: result.nextStageIndex,
          totalStages: result.totalStages
        });
      } else {
        setQuestion(null);
        setComplete(true);
      }
    } catch (answerError) {
      setError(getApiError(answerError, 'Could not evaluate this answer.'));
    } finally {
      setWorking(false);
    }
  }

  const selectedJob = jobs.find(job => job.id === jobId);
  const progress = question ? Math.round(((question.stageIndex + 1) / question.totalStages) * 100) : complete ? 100 : 0;
  const voiceInputSupported = Boolean(getSpeechRecognitionConstructor());

  return (
    <div className="stack">
      <section className="readiness-hero shadow-glow">
        <div className="stack-sm">
          <div className="row"><Sparkles size={18} /><strong>Talentra AI Interview Practice</strong></div>
          <h1 style={{ color: '#fff' }}>Practise for your next role</h1>
          <p className="muted" style={{ maxWidth: 720 }}>Enter a job position to generate a structured, adaptive interview. Listen to each question and answer by voice or text; get coaching before the next question.</p>
        </div>
        <MessageSquare size={48} aria-hidden="true" />
      </section>

      <div className="card stack">
        <div className="grid2" style={{ alignItems: 'end' }}>
          <div className="field">
            <label htmlFor="interview-role">Job position</label>
            <input id="interview-role" value={rolePosition} maxLength={120} onChange={event => {
              setRolePosition(event.target.value);
              setQuestion(null);
              setFeedback(null);
              setComplete(false);
            }} placeholder="e.g. Frontend Developer" disabled={working} />
          </div>
          <div className="field">
            <label htmlFor="interview-job">Add a verified listing for more context (optional)</label>
            <select id="interview-job" value={jobId} onChange={event => {
              const nextJobId = event.target.value;
              const nextJob = jobs.find(job => job.id === nextJobId);
              setJobId(nextJobId);
              if (nextJob) setRolePosition(nextJob.title);
              setQuestion(null);
              setFeedback(null);
              setComplete(false);
            }} disabled={loadingJobs || working}>
              <option value="">Position only</option>
              {jobs.map(job => <option key={job.id} value={job.id}>{job.title} — {job.companyName}</option>)}
            </select>
          </div>
        </div>

        <div className="interview-mode-row" role="radiogroup" aria-label="Interview style">
          <button type="button" role="radio" aria-checked={interviewMode === 'structured'} className={`interview-mode-card ${interviewMode === 'structured' ? 'active' : ''}`} onClick={() => setInterviewMode('structured')}>
            <strong>Structured practice</strong>
            <span>Balanced interview stages and coaching</span>
          </button>
          <button type="button" role="radio" aria-checked={interviewMode === 'micro1'} className={`interview-mode-card ${interviewMode === 'micro1' ? 'active' : ''}`} onClick={() => setInterviewMode('micro1')}>
            <strong>Micro1-style challenge</strong>
            <span>Faster, concise, evidence-led technical/role questions</span>
          </button>
        </div>

        <div className="info row" role="note">
          <CameraOff size={18} aria-hidden="true" />
          <span><strong>Voice-first, camera-off practice.</strong> This page never requests or uses your camera. Use voice or type your answer; coaching appears only after you submit it. This is practice, not live interview assistance.</span>
        </div>

        {selectedJob && (
          <div className="info">
            Preparing questions for <strong>{selectedJob.title}</strong> at {selectedJob.companyName}.{' '}
            <a href={selectedJob.sourceUrl} target="_blank" rel="noreferrer"><ExternalLink size={14} /> Check original listing</a>
          </div>
        )}
        <label className="checkline">
          <input type="checkbox" checked={autoReadQuestions} onChange={event => setAutoReadQuestions(event.target.checked)} />
          <span>Read each generated question aloud automatically</span>
        </label>
        <label className="checkline">
          <input type="checkbox" checked={consent} onChange={event => setConsent(event.target.checked)} />
          <span>I consent to send the job position, optional listing details, and my typed or speech-transcribed answers to the configured AI provider for interview questions and feedback. Voice input uses my browser/device speech service; its audio handling depends on that provider. I will not include passwords, identity numbers, or other sensitive information.</span>
        </label>

        {error && <div className="danger" role="alert">{error}</div>}
        {voiceError && <div className="warning" role="status">{voiceError}</div>}
        {loadingJobs && <div className="muted">Loading optional verified job listings…</div>}
        {!loadingJobs && jobs.length === 0 && <div className="muted">You can still practise by entering a job position. Verified listings are optional.</div>}

        {!question && !complete && (
          <button type="button" onClick={() => void startInterview()} disabled={!rolePosition.trim() || !consent || working}>
            <Sparkles size={16} /> {working ? 'Preparing interview…' : interviewMode === 'micro1' ? 'Start Micro1-style practice' : 'Start structured interview'}
          </button>
        )}

        {question && (
          <div className="stack">
            <div className="row-between">
              <span className="badge primary">Question {question.stageIndex + 1} of {question.totalStages} · {question.stage}</span>
              <span className="muted">{progress}% complete</span>
            </div>
            <div className="progress"><span style={{ width: `${progress}%` }} /></div>
            <div className="list-item">
              <div className="row-between">
                <h2>{question.question}</h2>
                <button type="button" className="secondary" onClick={() => {
                  if ('speechSynthesis' in window) {
                    window.speechSynthesis.cancel();
                    window.speechSynthesis.speak(new SpeechSynthesisUtterance(question.question));
                  } else {
                    setVoiceError('Question read-aloud is not supported in this browser.');
                  }
                }}><Volume2 size={16} /> Listen again</button>
              </div>
              <div className="field" style={{ marginTop: 12 }}>
                <label htmlFor="interview-answer">Your answer {voiceInputSupported ? '— speak or type' : '— type'}</label>
                <textarea id="interview-answer" value={answer} onChange={event => setAnswer(event.target.value)} maxLength={5000} rows={7} placeholder="Use a real example. Be specific about what you did and the result; don't add facts that aren't true." />
                <small>{answer.length}/5000 characters</small>
              </div>
              <div className="row">
                <button type="button" onClick={toggleVoiceAnswer} disabled={!voiceInputSupported || working}>
                  {listening ? <MicOff size={15} /> : <Mic size={15} />}
                  {listening ? 'Stop voice answer' : 'Answer by voice'}
                </button>
                <button type="button" className="secondary" onClick={() => void submitAnswer()} disabled={!answer.trim() || !consent || working}>
                  <Send size={15} /> {working ? 'Reviewing your answer…' : 'Submit answer & continue'}
                </button>
              </div>
            </div>
          </div>
        )}

        {feedback && (
          <div className="card stack" style={{ background: '#f8f6ff' }}>
            <div className="row-between">
              <h2>Feedback: {feedbackStage}</h2>
              <span className="badge primary">Practice score {feedback.score}/100</span>
            </div>
            <div className="grid2">
              <div className="list-item">
                <strong>What worked</strong>
                {feedback.strengths.length
                  ? <ul>{feedback.strengths.map(item => <li key={item}>{item}</li>)}</ul>
                  : <p className="muted">Keep grounding your examples in real experience.</p>}
              </div>
              <div className="list-item">
                <strong>What to strengthen</strong>
                {feedback.improvements.length
                  ? <ul>{feedback.improvements.map(item => <li key={item}>{item}</li>)}</ul>
                  : <p className="muted">No specific improvement was returned.</p>}
              </div>
            </div>
            <div className="warning">This is practice coaching, not a hiring decision or guarantee. Review every suggestion and answer truthfully.</div>
          </div>
        )}

        {complete && (
          <div className="success stack-sm" role="status">
            <strong><CheckCircle2 size={17} /> Practice interview complete</strong>
            <span>Review your feedback and try again when you are ready.</span>
            <button type="button" className="secondary" style={{ width: 'fit-content' }} onClick={() => void startInterview()} disabled={!rolePosition.trim() || !consent || working}><RotateCcw size={15} /> Start again</button>
          </div>
        )}
      </div>
    </div>
  );
}
