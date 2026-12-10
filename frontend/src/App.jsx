import React, { useCallback, useEffect, useRef, useState } from 'react';
import { apiDownload, apiRequest, clearAuthToken, getAuthToken, saveAuthToken } from './api.js';
import ResumeBuilderPage from './components/ResumeBuilderPage.jsx';

const pages = [
  { id: 'dashboard', label: 'Dashboard', icon: '▦', path: '/app/dashboard' },
  { id: 'upload', label: 'Resume Analysis', icon: '▤', path: '/app/upload' },
  { id: 'job-match', label: 'Job Match', icon: '⌕', path: '/app/job-match' },
  { id: 'builder', label: 'Resume Builder', icon: '▧', path: '/app/builder' },
  { id: 'templates', label: 'Templates', icon: '▣', path: '/app/templates' },
  { id: 'interview', label: 'Interview Prep & Guides', icon: '◉', path: '/app/interview' },
  { id: 'history', label: 'History', icon: '◷', path: '/app/history' },
  { id: 'suggestions', label: 'AI Suggestions', icon: '✣', path: '/app/suggestions' },
  { id: 'ats-check', label: 'ATS Compatibility', icon: '✓', path: '/app/ats-check' },
  { id: 'mock-interview', label: 'Mock Interview', icon: '◉', path: '/app/mock-interview' },
  { id: 'assistant', label: 'AI Career Assistant', icon: '✦', path: '/app/assistant' },
  { id: 'profile', label: 'Profile', icon: '♙', path: '/app/profile' },
  { id: 'settings', label: 'Settings', icon: '⚙', path: '/app/settings' },
];

const initialPath = () => window.location.pathname.replace(/\/$/, '') || '/';
const userInitials = (name = '') => name.trim().split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0].toUpperCase()).join('') || 'GU';
const firstName = (name = '') => name.trim().split(/\s+/).filter(Boolean)[0] || 'there';
function practiceFeedback(answer) {
  const wordCount = answer.trim().split(/\s+/).filter(Boolean).length;
  if (wordCount < 15) {
    return 'Try adding more detail: describe the situation, what you did, and the result.';
  }
  if (/\d|%|\b(increased|reduced|improved|delivered|result)\b/i.test(answer)) {
    return 'Your answer includes a concrete outcome. Make sure to explain your individual contribution clearly.';
  }
  return 'Your answer has a useful level of detail. Add a specific result or example to make the impact clearer.';
}
function useSavedState(key, initialValue) {
  const [value, setValue] = useState(() => {
    const saved = window.localStorage.getItem(key);
    if (!saved) return initialValue;
    try {
      return JSON.parse(saved);
    } catch (error) {
      if (!(error instanceof SyntaxError)) throw error;
      console.error(`Could not read saved ${key}; resetting it.`, error);
      window.localStorage.removeItem(key);
      return initialValue;
    }
  });

  useEffect(() => {
    window.localStorage.setItem(key, JSON.stringify(value));
  }, [key, value]);

  return [value, setValue];
}
const routeFor = (path) => {
  path = path.replace(/^\/app/, '');
  const routes = {
    '/': 'splash',
    '/splash': 'splash',
    '/home': 'home',
    '/landing': 'home',
    '/intro': 'intro',
    '/login': 'login',
    '/signup': 'signup',
    '/dashboard': 'dashboard',
    '/upload': 'upload',
    '/upload-resume': 'upload',
    '/analysis': 'analysis',
    '/resume-analysis': 'analysis',
    '/ats-check': 'ats-check',
    '/ats-compatibility': 'ats-check',
    '/job-match': 'job-match',
    '/job-description': 'job-match',
    '/suggestions': 'suggestions',
    '/ai-suggestions': 'suggestions',
    '/templates': 'templates',
    '/builder': 'builder',
    '/interview': 'interview',
    '/interview-prep': 'interview',
    '/history': 'history',
    '/analytics': 'history',
    '/mock-interview': 'mock-interview',
    '/assistant': 'assistant',
    '/career-assistant': 'assistant',
    '/chat': 'assistant',
    '/profile': 'profile',
    '/profile-setup': 'profile-setup',
    '/settings': 'settings',
  };
  return routes[path] || 'dashboard';
};

function App() {
  const [path, setPath] = useState(initialPath);
  const [notice, setNotice] = useState('');
  const [search, setSearch] = useState('');
  const searchInputRef = useRef(null);
  const [analysisResult, setAnalysisResult] = useState(null);
  const [resumes, setResumes] = useState([]);
  const [currentUser, setCurrentUser] = useState(null);
  const searchMatches = search.trim()
    ? [
      ...pages.filter((item) => item.label.toLowerCase().includes(search.trim().toLowerCase()))
        .map((item) => ({ label: item.label, path: item.path })),
      ...resumes.filter((item) => item.originalName.toLowerCase().includes(search.trim().toLowerCase()))
        .map((item) => ({ label: item.originalName, resume: item })),
    ].slice(0, 6)
    : [];

  useEffect(() => {
    if (!getAuthToken()) {
      setCurrentUser(null);
      return;
    }
    apiRequest('/auth/me').then(({ user }) => {
      setCurrentUser(user);
    }).catch((error) => setNotice(error.message));
    apiRequest('/resumes').then(({ resumes: items }) => {
      setResumes(items);
      setAnalysisResult((current) => current || items[0] || null);
    }).catch((error) => setNotice(error.message));
  }, [path]);

  useEffect(() => {
    const handlePopState = () => setPath(initialPath());
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  useEffect(() => {
    const handleSearchShortcut = (event) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handleSearchShortcut);
    return () => window.removeEventListener('keydown', handleSearchShortcut);
  }, []);

  useEffect(() => {
    if (!notice) return undefined;
    const timeout = window.setTimeout(() => setNotice(''), 3000);
    return () => window.clearTimeout(timeout);
  }, [notice]);

  const navigate = useCallback((nextPath) => {
    if (!nextPath) return;
    const destination = nextPath.startsWith('/app') ? nextPath : `/app${nextPath === '/' ? '' : nextPath}`;
    window.history.pushState({}, '', destination);
    setPath(destination);
    window.scrollTo(0, 0);
  }, []);
  const openSearchMatch = (match) => {
    if (match.resume) {
      setAnalysisResult(match.resume);
      navigate('/analysis');
    } else {
      navigate(match.path);
    }
    setSearch('');
  };
  const downloadResume = async (resume) => {
    try {
      await apiDownload(`/resumes/${resume.id}/file`, resume.originalName);
    } catch (error) {
      setNotice(error.message);
    }
  };
  const deleteResume = async (resume) => {
    if (!window.confirm(`Delete ${resume.originalName} from your resume history?`)) return;
    try {
      await apiRequest(`/resumes/${resume.id}`, { method: 'DELETE' });
      setResumes((current) => current.filter((item) => item.id !== resume.id));
      setAnalysisResult((current) => current?.id === resume.id ? null : current);
      setNotice('Resume deleted.');
    } catch (error) {
      setNotice(error.message);
    }
  };
  const logout = () => {
    clearAuthToken();
    ['cv-insights-profile-details', 'cv-insights-career-profile', 'cv-insights-setting-Email notifications', 'cv-insights-setting-Weekly career digest', 'cv-insights-setting-Product updates', 'cv-insights-setting-Keep resume history'].forEach((key) => window.localStorage.removeItem(key));
    setCurrentUser(null);
    setResumes([]);
    setAnalysisResult(null);
    setNotice('');
    navigate('/login');
  };
  const page = routeFor(path);
  const isAuth = ['splash', 'intro', 'login', 'signup'].includes(page);
  const activePage = page === 'analysis' ? 'upload' : page;

  if (isAuth) {
    return (
      <>
        <AuthPage page={page} navigate={navigate} notify={setNotice} />
        {notice && <div className="toast">{notice}</div>}
      </>
    );
  }

  if (page === 'home') {
    return (
      <>
        <LandingPage navigate={navigate} />
        {notice && <div className="toast">{notice}</div>}
      </>
    );
  }

  if (!getAuthToken()) {
    return (
      <>
        <AuthPage page="login" navigate={navigate} notify={setNotice} />
        {notice && <div className="toast">{notice}</div>}
      </>
    );
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <a className="brand" href="/app/dashboard" onClick={(event) => { event.preventDefault(); navigate('/dashboard'); }}>
          <span className="brand-mark">CV</span>
          <span className="brand-copy"><b>CV INSIGHTS</b><small>Your AI career copilot</small></span>
        </a>
        <nav className="side-nav" aria-label="Main navigation">
          <span className="nav-caption">WORKSPACE</span>
          {pages.slice(0, -2).map((item) => (
            <a key={item.id} className={`nav-link ${activePage === item.id ? 'active' : ''}`} href={item.path}
              onClick={(event) => { event.preventDefault(); navigate(item.path); }}>
              <span className="nav-icon">{item.icon}</span>{item.label}
              {item.id === 'suggestions' && <span className="nav-new">NEW</span>}
            </a>
          ))}
          <span className="nav-caption nav-caption-account">ACCOUNT</span>
          {pages.slice(-2).map((item) => (
            <a key={item.id} className={`nav-link ${activePage === item.id || (page === 'profile-setup' && item.id === 'profile') ? 'active' : ''}`} href={item.path}
              onClick={(event) => { event.preventDefault(); navigate(item.path); }}>
              <span className="nav-icon">{item.icon}</span>{item.label}
            </a>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <button className="sidebar-user" onClick={() => navigate('/profile')}>
            <span className="avatar avatar-small">{userInitials(currentUser?.name)}</span>
            <span><b>{currentUser?.name || 'Your account'}</b><small>{currentUser ? 'Free plan' : 'Loading account...'}</small></span>
            <span className="user-menu">•••</span>
          </button>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div className="breadcrumbs"><span>Workspace</span><b>/</b><strong>{pageTitle(page)}</strong></div>
          <div className="topbar-actions">
            <div className="global-search-wrap">
              <label className="global-search"><span>⌕</span><input ref={searchInputRef} value={search} onChange={(event) => setSearch(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter' && searchMatches[0]) openSearchMatch(searchMatches[0]); if (event.key === 'Escape') setSearch(''); }} placeholder="Search pages and resumes..." aria-label="Search pages and resumes" aria-expanded={searchMatches.length > 0} /><kbd>⌘ K</kbd></label>
              {searchMatches.length > 0 && <div className="global-search-results" role="listbox">{searchMatches.map((match) => <button key={match.path || match.label} role="option" aria-selected="false" onClick={() => openSearchMatch(match)}>{match.label}<span>{match.resume ? 'Resume' : 'Page'}</span></button>)}</div>}
            </div>
            <button className="icon-button" aria-label="Notifications" onClick={() => setNotice('You’re all caught up!')}>♧<i /></button>
            <button className="top-user" onClick={() => navigate('/profile')}><span className="avatar avatar-small">{userInitials(currentUser?.name)}</span><span>{currentUser ? firstName(currentUser.name) : 'Account'}</span><span className="chevron">⌄</span></button>
            <button className="logout-button" onClick={logout}>
              <svg aria-hidden="true" viewBox="0 0 24 24" fill="none">
                <path d="M10 17l5-5-5-5M15 12H3m9-7h6a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-6" />
              </svg>
              <span>Log out</span>
            </button>
          </div>
        </header>
        <div className="page-content">
          {page === 'dashboard' && <Dashboard navigate={navigate} resumes={resumes} user={currentUser} />}
          {page === 'upload' && <Upload navigate={navigate} notify={setNotice} onAnalysis={(item) => { setAnalysisResult(item); setResumes((current) => [item, ...current.filter((resume) => resume.id !== item.id)]); }} resumes={resumes} onOpen={(item) => { setAnalysisResult(item); navigate('/analysis'); }} />}
          {page === 'analysis' && <Analysis navigate={navigate} notify={setNotice} result={analysisResult} />}
          {page === 'ats-check' && <ATSCheck navigate={navigate} notify={setNotice} result={analysisResult || resumes[0]} />}
          {page === 'job-match' && <JobMatch notify={setNotice} resumes={resumes} />}
          {page === 'suggestions' && <Suggestions navigate={navigate} />}
          {page === 'templates' && <Templates notify={setNotice} navigate={navigate} />}
          {page === 'builder' && <ResumeBuilderPage notify={setNotice} user={currentUser} />}
          {page === 'interview' && <InterviewPrep navigate={navigate} notify={setNotice} />}
          {page === 'history' && <History navigate={navigate} resumes={resumes} onOpen={(item) => { setAnalysisResult(item); navigate('/analysis'); }} onDownload={downloadResume} onDelete={deleteResume} />}
          {page === 'mock-interview' && <MockInterview notify={setNotice} />}
          {page === 'assistant' && <CareerAssistant navigate={navigate} notify={setNotice} user={currentUser} />}
          {page === 'profile' && <Profile notify={setNotice} user={currentUser} />}
          {page === 'settings' && <Settings notify={setNotice} user={currentUser} onAccountDeleted={logout} />}
          {page === 'profile-setup' && <ProfileSetup navigate={navigate} notify={setNotice} />}
        </div>
      </main>
      {notice && <div className="toast">{notice}</div>}
    </div>
  );
}

function pageTitle(page) {
  const titles = { dashboard: 'Dashboard', upload: 'Resume Analysis', analysis: 'Analysis Results', 'ats-check': 'ATS Compatibility', 'job-match': 'Job Match', suggestions: 'AI Suggestions', templates: 'Resume Templates', builder: 'Resume Builder', interview: 'Interview Prep & Guides', history: 'History & Analytics', 'mock-interview': 'Mock Interview', assistant: 'AI Career Assistant', profile: 'Profile & Settings', settings: 'Settings', 'profile-setup': 'Profile Setup' };
  return titles[page] || 'Dashboard';
}

function PageHeading({ eyebrow, title, subtitle, action }) {
  return <div className="page-heading"><div>{eyebrow && <div className="eyebrow">{eyebrow}</div>}<h1>{title}</h1>{subtitle && <p>{subtitle}</p>}</div>{action && <div className="heading-action">{action}</div>}</div>;
}
function Button({ children, onClick, variant = 'primary', type = 'button', disabled = false }) {
  return <button type={type} className={`button ${variant}`} onClick={onClick} disabled={disabled}>{children}</button>;
}
function Card({ children, className = '' }) {
  return <section className={`card ${className}`}>{children}</section>;
}
function ProgressRing({ score, label = 'ATS Score', size = 'large' }) {
  return <div className={`progress-ring ${size}`} style={{ '--score': `${score}%` }}><div><strong>{score}%</strong><span>{label}</span></div></div>;
}
function VoiceAnswerTools({ text, onTranscript, notify, disabled = false }) {
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const recognitionRef = useRef(null);
  const recognitionAvailable = typeof window !== 'undefined' && Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);
  const speechAvailable = typeof window !== 'undefined' && Boolean(window.speechSynthesis && window.SpeechSynthesisUtterance);

  useEffect(() => () => {
    recognitionRef.current?.abort();
    window.speechSynthesis?.cancel();
  }, []);
  useEffect(() => {
    window.speechSynthesis?.cancel();
    setSpeaking(false);
  }, [text]);

  const startListening = async () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      notify('Speech input is not supported in this browser. You can type your answer instead.');
      return;
    }
    const recognition = new SpeechRecognition();
    recognition.lang = 'en-US';
    recognition.continuous = false;
    recognition.interimResults = false;
    if ('processLocally' in recognition && typeof SpeechRecognition.available === 'function') {
      try {
        const localStatus = await SpeechRecognition.available({ langs: ['en-US'], processLocally: true, quality: 'dictation' });
        if (localStatus === 'available') recognition.processLocally = true;
      } catch {
        // Older browser implementations can still use their default recognition service.
      }
    }
    recognition.onresult = (event) => {
      const transcript = Array.from(event.results).slice(event.resultIndex)
        .map((result) => result[0]?.transcript || '').join(' ').trim();
      if (transcript) onTranscript(transcript);
    };
    recognition.onerror = (event) => {
      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
        notify('Microphone or speech recognition is unavailable. Check browser permission, then try typing.');
      } else if (event.error !== 'no-speech' && event.error !== 'aborted') {
        notify(`Speech input failed (${event.error}). You can type your answer instead.`);
      }
    };
    recognition.onend = () => setListening(false);
    recognitionRef.current = recognition;
    try {
      recognition.start();
      setListening(true);
    } catch {
      setListening(false);
      notify('Could not start speech input. Please try again or type your answer.');
    }
  };

  const toggleSpeaking = () => {
    if (!speechAvailable) {
      notify('Text-to-speech is not available in this browser.');
      return;
    }
    if (speaking) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
      return;
    }
    const utterance = new window.SpeechSynthesisUtterance(text);
    utterance.lang = 'en-US';
    utterance.rate = 0.95;
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utterance);
    setSpeaking(true);
  };

  return <div className="voice-answer-tools">
    <Button variant="secondary" disabled={disabled || !recognitionAvailable || listening} onClick={startListening}>{listening ? 'Listening...' : 'Answer by voice'}</Button>
    {listening && <Button variant="secondary" onClick={() => recognitionRef.current?.stop()}>Stop listening</Button>}
    <Button variant="secondary" disabled={disabled || !speechAvailable || !text} onClick={toggleSpeaking}>{speaking ? 'Stop reading' : 'Read question aloud'}</Button>
    <small>Voice input uses your browser speech service; on-device recognition is used when available.</small>
  </div>;
}

function InterviewSettings({ difficulty, setDifficulty, round, setRound }) {
  return <div className="interview-settings" aria-label="Interview question settings">
    <label className="field-label">Difficulty<select value={difficulty} onChange={(event) => setDifficulty(event.target.value)}><option value="easy">Easy</option><option value="medium">Medium</option><option value="hard">Hard</option></select></label>
    <label className="field-label">Interview round<select value={round} onChange={(event) => setRound(event.target.value)}><option value="mixed">Mixed round</option><option value="technical">Technical</option><option value="hr">HR / Behavioral</option><option value="system-design">System design</option><option value="managerial">Managerial</option></select></label>
  </div>;
}

function StatCard({ icon, label, value, change, color }) {
  return <div className="stat-card"><span className={`stat-icon ${color}`}>{icon}</span><div className="stat-label">{label}</div><strong>{value}</strong><div className={`stat-change ${change.startsWith('-') ? 'down' : ''}`}>{change}</div></div>;
}

function Dashboard({ navigate, resumes, user }) {
  const latestResume = resumes[0];
  const latestAnalysis = latestResume?.analysis;
  const matchedKeywordCount = latestAnalysis?.matchedKeywords?.length || 0;
  const averageScore = resumes.length
    ? Math.round(resumes.reduce((sum, item) => sum + (item.analysis?.score || 0), 0) / resumes.length)
    : null;

  return <>
    <PageHeading
      eyebrow="YOUR CAREER, IN FOCUS"
      title={<>Make your next move<br />your best one yet.</>}
      subtitle={`Welcome back, ${firstName(user?.name)}. Your progress is ready when you are.`}
      action={<Button onClick={() => navigate('/upload')}>Analyze resume</Button>}
    />

    <div className="stats-grid">
      <StatCard icon="CV" label="Resumes analyzed" value={resumes.length} change="Saved to your history" color="purple" />
      <StatCard icon="ATS" label="Average ATS score" value={averageScore === null ? '—' : `${averageScore}%`} change={averageScore === null ? 'Analyze your first resume' : 'Across your analyses'} color="blue" />
      <StatCard icon="KEY" label="Keywords matched" value={latestAnalysis ? matchedKeywordCount : '—'} change={latestAnalysis ? 'On your latest resume' : 'Add a job description'} color="green" />
      <StatCard icon="CV" label="Resume templates" value="Ready" change="Explore designs" color="orange" />
    </div>

    <div className="dashboard-focus-grid">
      <Card className="dashboard-latest-card">
        <div className="section-title">
          <div>
            <h2>Latest resume analysis</h2>
            <p>{latestResume?.originalName || 'Your resume insights will appear here.'}</p>
          </div>
          {latestResume && <button className="text-link" onClick={() => navigate('/analysis')}>Open analysis &gt;</button>}
        </div>
        {latestAnalysis ? (
          <div className="dashboard-score-panel">
            <ProgressRing score={latestAnalysis.score || 0} label="ATS score" />
            <div className="dashboard-score-copy">
              <span className="dashboard-status">{latestAnalysis.score >= 75 ? 'GOOD FOUNDATION' : 'ROOM TO GROW'}</span>
              <h3>{latestAnalysis.score >= 75 ? 'You are building a strong match.' : 'A few focused edits can help.'}</h3>
              <p>{matchedKeywordCount} role keywords matched. Review your missing skills and include only the ones that reflect your experience.</p>
              <Button variant="secondary" onClick={() => navigate('/analysis')}>View insights</Button>
            </div>
          </div>
        ) : (
          <div className="dashboard-empty-analysis">
            <span className="dashboard-empty-icon">CV</span>
            <div><b>Start with one resume</b><p>Compare your experience with a job description to get an ATS score and keyword insights.</p></div>
            <Button variant="secondary" onClick={() => navigate('/upload')}>Analyze a resume</Button>
          </div>
        )}
      </Card>

      <Card className="dashboard-next-steps">
        <div className="section-title"><div><h2>Your next best steps</h2><p>Small updates, stronger resumes.</p></div></div>
        <button className="dashboard-step" onClick={() => navigate('/upload')}>
          <span className="dashboard-step-number violet">01</span>
          <span><b>Check a role match</b><small>Compare your resume with a job description.</small></span>
          <span className="dashboard-step-arrow">&gt;</span>
        </button>
        <button className="dashboard-step" onClick={() => navigate('/builder')}>
          <span className="dashboard-step-number cyan">02</span>
          <span><b>Polish your resume</b><small>Update your experience in the resume builder.</small></span>
          <span className="dashboard-step-arrow">&gt;</span>
        </button>
        <button className="dashboard-step" onClick={() => navigate('/templates')}>
          <span className="dashboard-step-number blue">03</span>
          <span><b>Choose a polished template</b><small>Give your experience a confident finish.</small></span>
          <span className="dashboard-step-arrow">&gt;</span>
        </button>
      </Card>
    </div>

    <Card className="activity-card dashboard-recent-activity">
      <div className="section-title"><div><h2>Recent activity</h2><p>Your latest career moves.</p></div><button className="text-link" onClick={() => navigate('/history')}>View history &gt;</button></div>
      <ActivityList resumes={resumes} />
    </Card>
  </>;
}function QuickAction({ icon, color, label, onClick }) {
  return <button className="quick-action" onClick={onClick}><span className={`quick-icon ${color}`}>{icon}</span><b>{label}</b><span className="arrow">↗</span></button>;
}
function ActivityList({ resumes = [] }) {
  const items = resumes.slice(0, 5).map((item) => ['PDF', item.originalName, new Date(item.createdAt).toLocaleDateString(), `${item.analysis?.score || 0}%`, 'pdf']);
  if (!items.length) return <p className="empty-results">No resumes analyzed yet.</p>;
  return <div className="activity-list">{items.map(([type, name, date, score, color]) => <div className="activity-row" key={name}><span className={`file-icon ${color}`}>{type}</span><div className="activity-name"><b>{name}</b><span>{date}</span></div><span className={`score-pill ${score === '74%' ? 'warning' : ''}`}>{score}</span><button className="more-button">•••</button></div>)}</div>;
}

function Dropzone({ onFile, uploading, notify }) {
  const [fileName, setFileName] = useState('');
  const [selectedFile, setSelectedFile] = useState(null);
  const inputRef = useRef(null);
  const chooseFile = (file) => {
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.pdf') || (file.type && file.type !== 'application/pdf')) {
      setFileName('');
      setSelectedFile(null);
      notify('Choose a PDF file to continue.');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setFileName('');
      setSelectedFile(null);
      notify('The PDF must be 10 MB or smaller.');
      return;
    }
    setFileName(file.name);
    setSelectedFile(file);
    return file;
    return file;
  };
  return <div className="dropzone" onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); chooseFile(event.dataTransfer.files[0]); }}>
    <input ref={inputRef} type="file" accept="application/pdf,.pdf" hidden onChange={(event) => chooseFile(event.target.files[0])} />
    <span className="upload-cloud">↑</span><b>{fileName || 'Drag & drop your resume here'}</b><span>or click below to browse files</span>
    <Button disabled={uploading} onClick={() => {
      if (!fileName) {
        inputRef.current?.click();
        return;
      }
      if (selectedFile) onFile(selectedFile);
    }}>{uploading ? 'Uploading and analyzing…' : fileName ? 'Analyze resume →' : 'Choose PDF'}</Button>
    <small>PDF only · Max file size: 10 MB</small>
  </div>;
}

function Upload({ navigate, notify, onAnalysis, resumes, onOpen }) {
  const [jobDescription, setJobDescription] = useState('');
  const [uploading, setUploading] = useState(false);

  const uploadResume = async (file) => {
    if (!jobDescription.trim()) {
      notify('Paste the job description to compare your resume against.');
      return;
    }

    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('resume', file);
      formData.append('jobDescription', jobDescription);
      const response = await apiRequest('/resumes/upload', {
        method: 'POST',
        body: formData,
      });
      onAnalysis(response.resume);
      navigate('/analysis');
    } catch (error) {
      notify(error.message);
    } finally {
      setUploading(false);
    }
  };

  return <>
    <PageHeading eyebrow="RESUME TOOLS" title="Upload your resume" subtitle="Get an instant ATS analysis, keyword match, and AI-powered suggestions." />
    <div className="upload-layout">
      <Card className="upload-main-card"><div className="section-title"><div><h2>Start with your resume</h2><p>Upload a file to see how it performs with applicant tracking systems.</p></div><span className="secure-note">♢ Secure &amp; private</span></div>
        <label className="field-label upload-job-description">Job description<textarea rows="6" maxLength="30000" value={jobDescription} onChange={(event) => setJobDescription(event.target.value)} placeholder="Paste the job description here. We’ll compare its skills and keywords with your resume." /></label>
        <Dropzone onFile={uploadResume} uploading={uploading} notify={notify} />
        <div className="supported-files"><span>✓ Text-based PDF</span><span>✓ Private to your account</span><span>✓ Up to 10 MB</span></div>
      </Card>
      <Card className="why-card"><span className="why-icon">✧</span><h2>Why analyze your resume?</h2><p>Make sure your experience gets noticed by both recruiters and applicant tracking systems.</p><div className="benefit-list"><span><i>✓</i><b>Get your ATS score</b><small>See how your resume ranks</small></span><span><i>✓</i><b>Find missing keywords</b><small>Match skills to your next role</small></span><span><i>✓</i><b>Receive AI suggestions</b><small>Improve impact and clarity</small></span><span><i>✓</i><b>Track your progress</b><small>Keep every version organized</small></span></div></Card>
    </div>
    <div className="upload-footnote">🔒 Your resume is encrypted and private. We never share your data.</div>
    <div className="upload-recent"><div className="section-title"><div><h2>Recently analyzed</h2><p>Open a previous result whenever you need it.</p></div><button className="text-link" onClick={() => navigate("/history")}>View history</button></div>{resumes?.length ? resumes.slice(0, 5).map((item) => <button className="activity-row recent-analysis-card" key={item.id} onClick={() => onOpen(item)}><span className="file-icon pdf">PDF</span><span className="activity-name"><b>{item.originalName}</b><span>{new Date(item.createdAt).toLocaleString()}</span></span><span className="score-pill">{item.analysis?.score || 0}%</span></button>) : <p>No resumes saved yet.</p>}</div>
  </>;
}

function Analysis({ navigate, result }) {
  if (result?.analysis) {
    const { analysis } = result;
    return <>
      <PageHeading eyebrow="RESUME TOOLS / KEYWORD ANALYSIS" title="Resume analysis" subtitle={`${result.originalName} · Saved to your account`} action={<Button variant="secondary" onClick={() => navigate('/upload')}>Analyze another resume</Button>} />
      <Card className="analysis-banner">
        <div className="banner-score"><ProgressRing score={analysis.score} label="Keyword match" /></div>
        <div className="banner-copy"><span className="status-label">RESUME / JOB MATCH</span><h2>{analysis.score}% keyword match</h2><p>Matched {analysis.matchedKeywords.length} of {analysis.jobKeywords.length} keywords found in the job description.</p><div className="banner-pills"><span>{analysis.matchedKeywords.length} matched</span><span>{analysis.missingKeywords.length} to consider</span><span>Text-based analysis</span></div></div>
      </Card>
      <PriorityKeywords analysis={analysis} />
      <div className="keyword-columns">
        <Card><div className="section-title"><div><h2>Keywords found in your resume</h2><p>Skills and terms extracted from the uploaded PDF.</p></div></div><KeywordTags values={analysis.resumeKeywords} /></Card>
        <Card><div className="section-title"><div><h2>Matched job keywords</h2><p>These terms appear in both your resume and the job description.</p></div></div><KeywordTags values={analysis.matchedKeywords} /></Card>
        <Card><div className="section-title"><div><h2>Keywords to consider</h2><p>Only add them if they honestly reflect your experience.</p></div></div><KeywordTags warning values={analysis.missingKeywords} /></Card>
      </div>
      <Card className="analysis-explanation"><b>How this score is calculated</b><p>Coverage is weighted by job importance: explicitly required terms count 4 points, recognized skills count 2 points, and other repeated terms count 1 point. The score is the matched points divided by all job keyword points. It is a text-based estimate, not a prediction from an ATS vendor or a guarantee of interview results.</p></Card>
    </>;
  }

  return <Card className="empty-state"><h2>No resume analysis selected</h2><p>Upload a resume with a job description to create an analysis, or choose one from your history.</p><div className="button-row"><Button onClick={() => navigate('/upload')}>Upload a resume</Button><Button variant="secondary" onClick={() => navigate('/history')}>Open history</Button></div></Card>;
}

function ATSCheck({ navigate, result }) {
  if (!result?.analysis) {
    return <Card className="empty-state"><h2>No resume to check yet</h2><p>Upload and analyze a resume first. This page will show the real keyword results from that analysis.</p><Button onClick={() => navigate('/upload')}>Upload a resume</Button></Card>;
  }
  const { analysis } = result;
  const checks = [
    ['✓', 'PDF uploaded', result.originalName, 'Passed'],
    ['✓', 'Resume text extracted', `${analysis.resumeKeywords.length} terms found`, analysis.resumeKeywords.length ? 'Passed' : 'Needs review'],
    ['✓', 'Job description compared', `${analysis.jobKeywords.length} terms found`, analysis.jobKeywords.length ? 'Passed' : 'Needs review'],
    ['✓', 'Terms matched', `${analysis.matchedKeywords.length} matching terms`, analysis.matchedKeywords.length ? 'Passed' : 'Needs review'],
  ];
  const passed = checks.filter(([, , , status]) => status === 'Passed').length;
  return <>
    <PageHeading eyebrow="RESUME TOOLS" title="Resume keyword check" subtitle="View the comparison from your selected resume analysis." action={<Button variant="secondary" onClick={() => navigate('/upload')}>Check another resume</Button>} />
    <PriorityKeywords analysis={analysis} />
    <Card className="ats-overview-card"><div className="ats-score-overview"><ProgressRing score={analysis.score} label="Keyword match" /><div><span className="ats-status-label">{passed} of {checks.length} checks passed</span><h2>{result.originalName}</h2><p>This is a text and keyword comparison only, not a guarantee of ATS compatibility.</p></div></div><div className="ats-overview-metrics"><span><b>{analysis.resumeKeywords.length}</b>Resume terms</span><span><b>{analysis.jobKeywords.length}</b>Job terms</span><span><b>{analysis.matchedKeywords.length}</b>Matched terms</span></div></Card>
    <div className="ats-detail-grid"><Card><div className="section-title"><div><h2>Analysis checklist</h2><p>Checks available from this text-based analysis.</p></div></div><div className="ats-checklist">{checks.map(([icon,title,detail,status]) => <div className="ats-check-row" key={title}><span className={`ats-check-icon ${status === 'Passed' ? '' : 'needs-review'}`}>{icon}</span><span><b>{title}</b><small>{detail}</small></span><span className={`ats-check-status ${status === 'Passed' ? '' : 'needs-review'}`}>{status}</span></div>)}</div></Card><Card><div className="section-title"><div><h2>Keyword coverage</h2><p>Terms from the uploaded resume and job description.</p></div></div><div className="ats-keyword-meter"><div><span>Matched terms</span><b>{analysis.matchedKeywords.length} / {analysis.jobKeywords.length}</b></div><div className="skill-track"><i style={{ width: `${analysis.score}%` }} /></div></div><KeywordTags values={analysis.matchedKeywords} /><h3 className="mini-heading">Terms not found in the resume</h3><KeywordTags warning values={analysis.missingKeywords} /><div className="ats-recommendation"><b>Review missing terms</b><p>Only add a skill if it accurately reflects your experience.</p><Button onClick={() => navigate('/builder')}>Review resume suggestions →</Button></div></Card></div>
  </>;
}

function ScoreBreakdown() {
  return <div className="score-breakdown">{[['Skills match',92],['Experience',90],['Education',85],['Formatting',83],['Grammar & clarity',94]].map(([label,score])=><div className="score-line" key={label}><div><span>{label}</span><b>{score}%</b></div><div className="meter"><i style={{width:`${score}%`}}/></div></div>)}</div>;
}
function KeywordTags({ values, warning = false }) {
  return <div className={`keyword-tags ${warning ? 'warning-tags' : ''}`}>{values.map((value) => <span key={value}>{value}</span>)}</div>;
}

function PriorityKeywords({ analysis }) {
  const details = analysis.keywordDetails || [];
  const hasPriorityData = details.length > 0;
  const detailsByTerm = new Map(details.map((item) => [item.term, item]));
  const terms = analysis.importantKeywords?.length
    ? analysis.importantKeywords
    : analysis.jobKeywords.slice(0, 5);
  const keywords = terms.map((term) => detailsByTerm.get(term) || {
    term,
    importance: 'standard',
    matched: analysis.matchedKeywords.includes(term),
  });

  return <Card className="priority-keywords-card">
    <div className="section-title"><div><h2>{hasPriorityData ? 'Most important job keywords' : 'Keywords from this saved analysis'}</h2><p>{hasPriorityData ? 'Required terms and recognized skills are prioritized. Add a missing term only when it accurately describes your experience.' : 'This older analysis does not include keyword importance details.'}</p></div></div>
    <div className="priority-keyword-list">
      {keywords.map((keyword) => <div className="priority-keyword-row" key={keyword.term}>
        <span className="priority-keyword-name">{keyword.term}</span>
        <span className={`priority-keyword-level ${keyword.importance}`}>{keyword.importance === 'critical' ? 'Required' : keyword.importance === 'high' ? 'High priority' : 'Keyword'}</span>
        <span className={`priority-keyword-status ${keyword.matched ? 'matched' : 'missing'}`}>{keyword.matched ? 'In resume' : 'Missing'}</span>
      </div>)}
    </div>
  </Card>;
}
function RecommendationList({ notify }) {
  const suggestions = [['✦','Add a metrics-driven achievement','Include specific numbers that show your impact.','High impact'],['↗','Improve project descriptions','Highlight the tools, scope, and outcomes of your work.','Medium'],['✦','Use stronger action verbs','Replace passive wording with “led”, “built”, and “delivered”.','Medium']];
  return <div className="recommendation-list">{suggestions.map(([icon,title,desc,level])=><div className="recommendation" key={title}><span className="recommend-icon">{icon}</span><div><b>{title}</b><p>{desc}</p><span className="impact">{level}</span></div><button className="small-apply" onClick={() => notify(`Applied suggestion: ${title}`)}>Apply</button></div>)}</div>;
}

function JobMatch({ notify, resumes }) {
  const [job, setJob] = useState('Senior Software Engineer');
  const [company, setCompany] = useState('Acme Technologies');
  const [description, setDescription] = useState('');
  const [matched, setMatched] = useState(false);
  const resume = resumes[0];
  const resumeKeywords = resume?.analysis?.resumeKeywords || [];
  const stopWords = new Set(['about', 'after', 'also', 'and', 'are', 'based', 'been', 'build', 'built', 'can', 'company', 'create', 'develop', 'experience', 'for', 'from', 'have', 'help', 'into', 'looking', 'more', 'our', 'role', 'skills', 'team', 'their', 'this', 'using', 'will', 'with', 'work', 'years', 'you', 'your']);
  const jobKeywords = [...new Set(description.toLowerCase().match(/[a-z][a-z0-9+#./-]{2,}/g) || [])].filter((word) => !stopWords.has(word));
  const resumeKeywordSet = new Set(resumeKeywords.map((keyword) => keyword.toLowerCase()));
  const matchedKeywords = jobKeywords.filter((keyword) => resumeKeywordSet.has(keyword));
  const missingKeywords = jobKeywords.filter((keyword) => !resumeKeywordSet.has(keyword));
  const matchScore = jobKeywords.length ? Math.round((matchedKeywords.length / jobKeywords.length) * 100) : 0;
  return <>
    <PageHeading eyebrow="RESUME TOOLS" title="Job description matcher" subtitle="Compare a saved resume with a job description using a basic word-overlap check." />
    <div className="match-layout">
      <Card className="job-form"><div className="section-title"><div><h2>Job details</h2><p>Add the role you’re applying for.</p></div></div><label className="field-label">Job title<input value={job} onChange={(event)=>setJob(event.target.value)} /></label><label className="field-label">Company<input value={company} onChange={(event)=>setCompany(event.target.value)} /></label><label className="field-label">Job description<textarea value={description} onChange={(event)=>{setDescription(event.target.value);setMatched(false);}} rows="10" placeholder="Paste the job description here." /></label><Button onClick={()=>{if(!resume){notify('Upload and analyze a resume first.');return;}if(!description.trim()){notify('Paste a job description first.');return;}setMatched(true);}}>✦ Match my resume →</Button><small className="match-note">{resume ? `Resume: ${resume.originalName}` : 'No analyzed resume yet. Upload one to compare.'}</small></Card>
      <Card className="match-results"><div className="section-title"><div><h2>Match results</h2><p>{company || 'Your target company'} · {job || 'Target role'}</p></div><span className="match-live">{matched ? 'RESULT' : 'READY'}</span></div>{matched ? <><div className="match-score-wrap"><ProgressRing score={matchScore} label="Word overlap" /><div><b>{matchedKeywords.length} matching terms</b><p>This is a basic word comparison, not an AI or ATS score.</p></div></div><h3 className="mini-heading">Terms found in both</h3>{matchedKeywords.length ? <KeywordTags values={matchedKeywords} /> : <p className="empty-results">No matching terms found.</p>}<h3 className="mini-heading missing-heading">Job description terms not found in resume</h3>{missingKeywords.length ? <KeywordTags warning values={missingKeywords.slice(0, 20)} /> : <p className="empty-results">No unmatched terms found.</p>}</> : <p className="empty-results">Add a job description and click “Match my resume” to see the comparison.</p>}</Card>
    </div>
  </>;
}

function Suggestions({ navigate }) {
  const [filter, setFilter] = useState('All suggestions');
  const suggestions = [
    ['✹','Add measurable achievements','Replace broad responsibilities with specific results and numbers.','HIGH IMPACT','high'],
    ['↗','Improve project descriptions','Add the tools you used, the size of the project, and the outcome.','MEDIUM','medium'],
    ['✦','Use stronger action verbs','Use action words that clearly communicate your contribution.','MEDIUM','medium'],
    ['▤','Optimize your formatting','Keep headings consistent and make your most relevant experience easy to find.','LOW','low'],
  ];
  const visible = filter === 'All suggestions' ? suggestions : suggestions.filter((item) => item[3].toLowerCase().includes(filter.toLowerCase()));
  return <>
    <PageHeading eyebrow="CAREER COACH" title="Resume suggestions" subtitle="General writing guidance to help you improve your resume." />
    <Card className="analysis-explanation"><b>About these suggestions</b><p>These are general examples, not AI-generated recommendations. Review them and edit your resume yourself before using them.</p></Card>
    <div className="filter-tabs">{['All suggestions','High impact','Medium','Low'].map((tab)=><button key={tab} className={filter===tab?'selected':''} onClick={()=>setFilter(tab)}>{tab}{tab==='All suggestions'&&<span>4</span>}</button>)}</div>
    <div className="suggestion-stack">{visible.map(([icon,title,desc,level,color])=><Card className="suggestion-card" key={title}><span className={`suggestion-icon ${color}`}>{icon}</span><div className="suggestion-content"><div className="suggestion-heading"><h2>{title}</h2><span className={`impact-badge ${color}`}>{level}</span></div><p>{desc}</p><div className="suggestion-meta"><span>General guidance</span><span>Review before changing your resume</span></div></div><Button variant="secondary" onClick={()=>navigate('/builder')}>Open resume builder</Button></Card>)}</div>
  </>;
}

const templates = [
  ['Modern Minimal', 'Clean type, generous spacing, easy to scan.', 'modern', 'Modern'],
  ['Professional', 'Structured sections for experienced professionals.', 'professional', 'Professional'],
  ['Creative Edge', 'A bold sidebar and expressive visual hierarchy.', 'creative', 'Creative'],
  ['Executive Classic', 'A refined, centered layout with traditional type.', 'executive', 'Professional'],
  ['Student Friendly', 'Education and projects take the lead.', 'student', 'Student'],
  ['Two Column', 'A compact skills rail beside your experience.', 'columns', 'Modern'],
];

function TemplatePreview({ style }) {
  if (style === 'creative') {
    return <div className="resume-preview creative" aria-hidden="true"><div className="creative-sheet"><aside><span>JL</span><i /><i /><i /><b>SKILLS</b><i /><i /><i /></aside><main><strong>Jordan Lee</strong><small>PRODUCT DESIGNER</small><hr /><b>PROFILE</b><i /><i /><i /><b>EXPERIENCE</b><i /><i /><i /><i /><b>SELECTED WORK</b><i /><i /></main></div></div>;
  }

  if (style === 'executive') {
    return <div className="resume-preview executive" aria-hidden="true"><div className="executive-sheet"><strong>JORDAN LEE</strong><small>PRODUCT &amp; DESIGN LEADER</small><hr /><span>SAN FRANCISCO  |  LINKEDIN</span><b>EXECUTIVE PROFILE</b><i /><i /><i /><b>LEADERSHIP EXPERIENCE</b><i /><i /><i /><b>EDUCATION</b><i /><i /></div></div>;
  }

  if (style === 'student') {
    return <div className="resume-preview student" aria-hidden="true"><div className="student-sheet"><header><span>JL</span><div><strong>Jordan Lee</strong><small>DESIGN STUDENT</small></div></header><b>EDUCATION</b><i /><i /><div className="student-highlight"><b>SELECTED PROJECT</b><i /><i /></div><b>EXPERIENCE</b><i /><i /><b>TOOLS &amp; SKILLS</b><div className="student-tags"><i /><i /><i /><i /></div></div></div>;
  }

  if (style === 'columns') {
    return <div className="resume-preview columns" aria-hidden="true"><div className="columns-sheet"><aside><strong>Jordan<br />Lee</strong><small>CONTACT</small><i /><i /><small>SKILLS</small><i /><i /><i /><i /><small>EDUCATION</small><i /><i /></aside><main><b>PROFILE</b><i /><i /><i /><b>EXPERIENCE</b><i /><i /><i /><i /><i /><b>PROJECTS</b><i /><i /></main></div></div>;
  }

  if (style === 'professional') {
    return <div className="resume-preview professional" aria-hidden="true"><div className="professional-sheet"><header><strong>Jordan Lee</strong><small>PRODUCT DESIGNER</small><span>EMAIL  |  PHONE  |  LOCATION</span></header><b>SUMMARY</b><i /><i /><b>PROFESSIONAL EXPERIENCE</b><strong className="mini-role">Senior Product Designer</strong><i /><i /><i /><strong className="mini-role">Product Designer</strong><i /><i /><b>EDUCATION &amp; SKILLS</b><i /><i /></div></div>;
  }

  return <div className="resume-preview modern" aria-hidden="true"><div className="modern-sheet"><header><div><strong>Jordan Lee</strong><small>Product Designer</small></div><span>EMAIL  |  LINKEDIN</span></header><b>PROFILE</b><i /><i /><i /><b>EXPERIENCE</b><strong className="mini-role">Senior Product Designer</strong><i /><i /><i /><b>SELECTED PROJECTS</b><i /><i /><b>SKILLS</b><div className="modern-tags"><i /><i /><i /></div></div></div>;
}

function Templates({ notify, navigate }) {
  const [selected, setSelected] = useSavedState('cv-insights-selected-template', 'Modern Minimal');
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('All');
  const visible = templates.filter(([name, description, , templateCategory]) => {
    const matchesQuery = `${name} ${description}`.toLowerCase().includes(query.toLowerCase());
    const matchesCategory = category === 'All' || category === templateCategory;
    return matchesQuery && matchesCategory;
  });
  const continueWithTemplate = () => {
    notify(`${selected} selected. Your resume builder is ready.`);
    navigate('/builder');
  };

  return <>
    <PageHeading eyebrow="RESUME TOOLS" title="Resume templates" subtitle="Choose a design, then continue to the resume builder." action={<Button onClick={continueWithTemplate}>Continue with {selected} &gt;</Button>} />
    <div className="template-toolbar">
      <label className="template-search"><span aria-hidden="true">Search</span><input aria-label="Search templates" placeholder="Search templates..." value={query} onChange={(event) => setQuery(event.target.value)} /></label>
      <div className="filter-tabs compact" role="group" aria-label="Filter templates">
        {['All', 'Modern', 'Professional', 'Creative', 'Student'].map((item) => (
          <button key={item} type="button" className={category === item ? 'selected' : ''} onClick={() => setCategory(item)}>{item}</button>
        ))}
      </div>
    </div>
    {visible.length ? (
      <div className="template-grid">
        {visible.map(([name, description, style]) => (
          <button key={name} type="button" className={`template-card ${selected === name ? 'chosen' : ''}`} aria-pressed={selected === name} onClick={() => setSelected(name)}>
            <TemplatePreview style={style} />
            <span className="template-info"><span><b>{name}</b><small>{description}</small></span><span className={`template-select ${selected === name ? 'is-selected' : ''}`}>{selected === name ? 'Selected' : 'Select'}</span></span>
          </button>
        ))}
      </div>
    ) : <Card className="empty-state"><h2>No templates found</h2><p>Try another search or choose a different category.</p><Button variant="secondary" onClick={() => { setQuery(''); setCategory('All'); }}>Clear filters</Button></Card>}
  </>;
}
function Interview({ notify }) {
  const [question, setQuestion] = useState(0);
  const [difficulty, setDifficulty] = useState('medium');
  const [round, setRound] = useState('technical');
  const [questions, setQuestions] = useState([]);
  const [questionLoading, setQuestionLoading] = useState(true);
  const [answer, setAnswer] = useState('');
  const [feedback, setFeedback] = useState({ strengths: [], improvements: [] });
  const [attempted, setAttempted] = useState(0);
  const [loading, setLoading] = useState(false);
  const loadQuestions = async () => {
    setQuestionLoading(true);
    setQuestions([]);
    setQuestion(0);
    setAnswer('');
    setFeedback(null);
    setAttempted(0);
    try {
      const result = await apiRequest('/interview/questions', { method: 'POST', body: JSON.stringify({ role: 'Software Engineer', difficulty, round }) });
      setQuestions(Array.isArray(result.questions) ? result.questions : []);
      setQuestion(0);
      setAnswer('');
      setFeedback(null);
      setAttempted(0);
    } catch (error) {
      setQuestions([]);
      notify(error.message || 'Could not generate interview questions. Please try again.');
    } finally { setQuestionLoading(false); }
  };
  const questionsRequested = useRef(false);
  useEffect(() => {
    if (!questionsRequested.current) {
      questionsRequested.current = true;
      loadQuestions();
    }
  }, []);
  const submitAnswer = async () => {
    if (question >= questions.length || !questions.length) { notify('This session is complete. Start a new question set to continue.'); return; }
    if (!answer.trim()) {
      notify('Write an answer before submitting.');
      return;
    }
    setLoading(true);
    try {
      const result = await apiRequest('/interview/feedback', { method: 'POST', body: JSON.stringify({ question: questions[question], answer, role: 'Software Engineer' }) });
      setFeedback({ ...result, strengths: Array.isArray(result.strengths) ? result.strengths : [], improvements: Array.isArray(result.improvements) ? result.improvements : [] });
      setAttempted((current) => current + 1);
      setAnswer('');
      setQuestion((current) => Math.min(current + 1, questions.length));
    } catch (error) {
      notify(error.message || 'Could not get AI feedback. Please try again.');
    } finally {
      setLoading(false);
    }
  };
  const startNewSession = () => {
    loadQuestions();
  };
  return <>
    <PageHeading eyebrow="CAREER COACH" title="Interview preparation" subtitle="Get role-specific questions and AI feedback." action={<Button disabled={questionLoading} onClick={startNewSession}>＋ New practice session</Button>} />
    <InterviewSettings difficulty={difficulty} setDifficulty={setDifficulty} round={round} setRound={setRound} />
    <div className="interview-layout"><Card className="question-card"><div className="question-top"><span className="practice-tag">✦ TECHNICAL INTERVIEW</span><span>{question >= questions.length && questions.length ? 'Session complete' : `Question ${questions.length ? question + 1 : 0} of ${questions.length}`}</span></div><div className="question-progress"><i style={{width:`${(attempted / Math.max(questions.length, 1)) * 100}%`}}/></div><span className="question-number">{question >= questions.length && questions.length ? 'SESSION COMPLETE' : `QUESTION ${question+1}`}</span><h2>{questions[question] || (questionLoading ? 'Generating your AI interview question...' : question >= questions.length && questions.length ? 'You completed all 10 questions. Start a new set to practice again.' : 'Start a new session to generate questions.')}</h2><div className="question-tags"><span>Software Engineer</span><span className="medium-tag">Practice</span></div><label className="field-label">Your answer<textarea rows="9" disabled={questionLoading || question >= questions.length} placeholder="Type your answer here..." value={answer} onChange={(event)=>setAnswer(event.target.value)} /></label><VoiceAnswerTools text={questions[question] || "Interview question"} onTranscript={(transcript) => setAnswer((current) => current.trim() ? `${current.trim()} ${transcript}` : transcript)} notify={notify} disabled={questionLoading || question >= questions.length} /><div className="answer-actions"><Button variant="secondary" disabled={questionLoading || loading || !questions.length || question >= questions.length} onClick={()=>{setAnswer('');setFeedback(null);setQuestion((current)=>Math.min(current+1,questions.length));}}>Skip question</Button><Button disabled={loading || questionLoading || !questions.length || question >= questions.length} onClick={submitAnswer}>{loading ? 'Getting AI feedback...' : 'Get AI feedback'}</Button></div><div className="ai-feedback"><span>*</span><div><b>{feedback ? `${feedback.provider} feedback: ${feedback.score}/100` : "AI interview feedback"}</b><p>{feedback?.feedback || "Submit an answer to get coaching."}</p>{feedback && <p><b>Strengths:</b> {feedback.strengths.join(", ")}<br/><b>Next steps:</b> {feedback.improvements.join(", ")}</p>}</div></div></Card><Card className="interview-progress"><div className="section-title"><div><h2>Your progress</h2><p>Current practice session</p></div></div><div className="interview-ring"><ProgressRing score={Math.round((question / Math.max(questions.length, 1)) * 100)} label="Complete" /></div><div className="progress-metrics"><span>Questions attempted<b>{attempted} / {questions.length}</b></span><span>Feedback type<b>AI-powered</b></span><span>Questions left<b>{Math.max(questions.length - question, 0)}</b></span></div><div className="interview-hint"><b>✦ Practice tip</b><p>Use the STAR method: Situation, Task, Action, and Result.</p></div></Card></div>
  </>;
}

function InterviewPrep({ navigate, notify }) {
  const [role, setRole] = useState('Software Engineer');
  const [round, setRound] = useState('technical');
  const [completed, setCompleted] = useState([]);
  const roundContent = {
    technical: {
      label: 'Technical round',
      focus: 'Problem solving, system design, coding fundamentals, and role-specific skills.',
      questions: ['Explain a difficult technical decision you made.', 'How would you debug a slow production feature?', 'Describe a system you would design for this role.'],
      tips: ['Review core concepts for the target role.', 'Practice explaining trade-offs out loud.', 'Prepare two projects with measurable results.'],
    },
    hr: {
      label: 'HR / behavioural round',
      focus: 'Communication, teamwork, motivation, ownership, and workplace situations.',
      questions: ['Tell me about yourself.', 'Describe a conflict you resolved.', 'Why do you want this role?'],
      tips: ['Use the STAR structure for examples.', 'Keep answers focused and positive.', 'Connect your motivation to the company and role.'],
    },
    managerial: {
      label: 'Managerial round',
      focus: 'Leadership, prioritization, stakeholder management, and decision-making.',
      questions: ['How do you prioritize competing deadlines?', 'Tell me about a time you influenced a stakeholder.', 'How do you support a teammate who is struggling?'],
      tips: ['Bring examples of ownership and outcomes.', 'Explain how you make decisions with incomplete information.', 'Prepare questions about team goals and success measures.'],
    },
  };
  const content = roundContent[round];
  const frameworks = {
    STAR: { meaning: 'Best for behavioural stories', steps: [['S', 'Situation', 'Set the context briefly.'], ['T', 'Task', 'Explain your responsibility.'], ['A', 'Action', 'Describe what you did.'], ['R', 'Result', 'Share the measurable outcome.']] },
    CAR: { meaning: 'Best for concise achievement answers', steps: [['C', 'Challenge', 'What problem did you face?'], ['A', 'Action', 'What specific action did you take?'], ['R', 'Result', 'What changed because of your work?']] },
    PREP: { meaning: 'Best for opinion and technical concept questions', steps: [['P', 'Point', 'State your answer clearly.'], ['R', 'Reason', 'Explain why you think so.'], ['E', 'Example', 'Give a relevant example.'], ['P', 'Point', 'Close by connecting to the role.']] },
    SOAR: { meaning: 'Best for leadership and impact stories', steps: [['S', 'Situation', 'Describe the starting context.'], ['O', 'Obstacle', 'Explain the challenge or constraint.'], ['A', 'Action', 'Show how you led or responded.'], ['R', 'Result', 'Quantify the impact where possible.']] },
    FIVE_W: { meaning: 'Best for explaining projects clearly', steps: [['W1', 'What', 'What did you build or deliver?'], ['W2', 'Why', 'Why was it needed?'], ['W3', 'Work', 'How did you approach it?'], ['W4', 'Win', 'What was the outcome?']] },
  };
  const [framework, setFramework] = useState('STAR');
  const selectedFramework = frameworks[framework];
  const toggleChecklist = (index) => setCompleted((current) => current.includes(index) ? current.filter((item) => item !== index) : [...current, index]);
  return <>
    <PageHeading eyebrow="LEARN BEFORE YOU PRACTICE" title="Interview preparation" subtitle="Build your plan, study common questions, and prepare strong examples before starting a Mock Interview." action={<Button variant="secondary" onClick={() => navigate('/mock-interview')}>Start mock interview →</Button>} />
    <Card className="prep-controls"><div><b>Choose your target</b><span>Personalize your preparation plan.</span></div><label className="field-label">Target role<input value={role} onChange={(event) => setRole(event.target.value)} placeholder="e.g. Product Designer" /></label><label className="field-label">Interview round<select value={round} onChange={(event) => { setRound(event.target.value); setCompleted([]); }}><option value="technical">Technical</option><option value="hr">HR / Behavioural</option><option value="managerial">Managerial</option></select></label></Card>
    <div className="prep-grid"><Card><div className="section-title"><div><h2>{content.label}</h2><p>{content.focus}</p></div><span className="prep-round-badge">Study guide</span></div><div className="prep-checklist"><b>Preparation checklist</b>{content.tips.map((tip, index) => <label key={tip}><input type="checkbox" checked={completed.includes(index)} onChange={() => toggleChecklist(index)} /><span>{tip}</span></label>)}</div><div className="prep-progress"><i style={{ width: `${(completed.length / content.tips.length) * 100}%` }} /></div><small>{completed.length} of {content.tips.length} preparation steps complete</small></Card><Card><div className="section-title"><div><h2>Questions to prepare</h2><p>Draft short examples before you enter the simulation.</p></div></div><div className="prep-question-list">{content.questions.map((item, index) => <div key={item}><span>{index + 1}</span><div><b>{item}</b><small>Prepare a 60–90 second answer for {role || 'your target role'}.</small></div></div>)}</div></Card></div>
    <div className="prep-grid"><Card><div className="section-title"><div><h2>Answer frameworks</h2><p>{selectedFramework.meaning}</p></div></div><div className="prep-framework-tabs" role="tablist">{Object.keys(frameworks).map((key) => <button key={key} type="button" className={framework === key ? 'selected' : ''} onClick={() => setFramework(key)}>{key === 'FIVE_W' ? '5W' : key}</button>)}</div><div className="prep-framework">{selectedFramework.steps.map(([letter, title, detail]) => <span key={title}><b>{letter}</b><strong>{title}</strong><small>{detail}</small></span>)}</div></Card><Card className="prep-next-step"><span>✦</span><div><b>Ready to practice?</b><p>When you finish preparing, switch to Mock Interview for a timed 10-question AI session with scoring and feedback.</p><Button onClick={() => navigate('/mock-interview')}>Launch Mock Interview</Button></div></Card></div>
  </>;
}

function History({ navigate, resumes = [], onOpen, onDownload, onDelete }) {
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('All statuses');
  const [pageSize, setPageSize] = useState(5);
  const [page, setPage] = useState(0);
  const averageScore = resumes.length
    ? Math.round(resumes.reduce((total, item) => total + (item.analysis?.score || 0), 0) / resumes.length)
    : 0;
  const visibleRows = resumes.filter((item) => {
    const matchesQuery = item.originalName.toLowerCase().includes(query.trim().toLowerCase());
    const needsWork = (item.analysis?.score || 0) < 70;
    return matchesQuery && (status === 'All statuses' || (status === 'Needs work' ? needsWork : !needsWork));
  });
  const pageCount = Math.max(1, Math.ceil(visibleRows.length / pageSize));
  const currentPage = Math.min(page, pageCount - 1);
  const pageRows = visibleRows.slice(currentPage * pageSize, (currentPage + 1) * pageSize);
  return <div className="history-page">
    <PageHeading eyebrow="YOUR WORKSPACE" title="History &amp; analytics" subtitle="Review, download, or remove your saved resume analyses." action={<Button onClick={()=>navigate('/upload')}>＋ Analyze a resume</Button>} />
    <div className="stats-grid analytics-stats">
      <StatCard icon="▤" label="Total analyses" value={resumes.length} change="Saved resumes" color="purple" />
      <StatCard icon="↗" label="Average keyword match" value={`${averageScore}%`} change="Across your saved resumes" color="green" />
      <StatCard icon="✦" label="Suggestions applied" value="—" change="Not tracked yet" color="blue" />
      <StatCard icon="◷" label="Last analyzed" value={resumes[0] ? new Date(resumes[0].createdAt).toLocaleDateString() : '—'} change={resumes[0]?.originalName || 'No analyses yet'} color="orange" />
    </div>
    {resumes.length > 0 && <Card className="analytics-trend-card"><div className="section-title"><div><h2>Saved resume scores</h2><p>Keyword match scores from your saved analyses.</p></div></div><div className="history-score-list">{resumes.slice(0, 8).map((item) => <div key={item.id}><span>{item.originalName}</span><div className="skill-track"><i style={{ width: `${item.analysis?.score || 0}%` }} /></div><b>{item.analysis?.score || 0}%</b></div>)}</div></Card>}
    <Card className="history-card"><div className="history-filters"><label className="template-search">⌕ <input placeholder="Search files..." value={query} onChange={(event) => { setQuery(event.target.value); setPage(0); }} /></label><select aria-label="Filter by status" value={status} onChange={(event) => { setStatus(event.target.value); setPage(0); }}><option>All statuses</option><option>Analyzed</option><option>Needs work</option></select></div>
      {pageRows.length ? <div className="table-scroll"><table className="history-table"><thead><tr><th>FILE NAME</th><th>TYPE</th><th>DATE</th><th>KEYWORD MATCH</th><th>STATUS</th><th>ACTIONS</th></tr></thead><tbody>{pageRows.map((item) => { const score = item.analysis?.score || 0; const itemStatus = score < 70 ? 'Needs work' : 'Analyzed'; return <tr key={item.id}><td><span className="file-icon pdf">PDF</span><b>{item.originalName}</b></td><td>PDF</td><td>{new Date(item.createdAt).toLocaleDateString()}</td><td><span className={`score-pill ${score < 70 ? 'warning' : ''}`}>{score}%</span></td><td><span className={`status-chip ${itemStatus === 'Analyzed' ? 'complete' : 'pending'}`}>{itemStatus}</span></td><td><button className="table-action" aria-label={`Open analysis for ${item.originalName}`} onClick={() => onOpen(item)}>↗</button><button className="table-action" aria-label={`Download ${item.originalName}`} onClick={() => onDownload(item)}>↓</button><button className="table-action" aria-label={`Delete ${item.originalName}`} onClick={() => onDelete(item)}>×</button></td></tr>; })}</tbody></table></div> : <p className="empty-results">{resumes.length ? 'No resumes match these filters.' : 'No resumes analyzed yet. Upload a PDF and its results will appear here.'}</p>}
      <div className="table-footer"><span>Showing {pageRows.length ? currentPage * pageSize + 1 : 0}–{currentPage * pageSize + pageRows.length} of {visibleRows.length}</span><div className="pagination"><button disabled={currentPage === 0} onClick={() => setPage(currentPage - 1)}>‹</button><span className="current-page">{currentPage + 1} / {pageCount}</span><button disabled={currentPage >= pageCount - 1} onClick={() => setPage(currentPage + 1)}>›</button></div><select aria-label="Rows per page" value={pageSize} onChange={(event) => { setPageSize(Number(event.target.value)); setPage(0); }}><option value="5">5 per page</option><option value="10">10 per page</option><option value="20">20 per page</option></select></div>
    </Card>
  </div>;
}

function AnalyticsChart({ resumes = [] }) {
  const items = resumes.slice(0, 7).reverse();
  if (!items.length) return <p className="empty-results">Your resume score trend will appear after you analyze a resume.</p>;
  const points = items.map((item, index) => ({
    x: items.length === 1 ? 300 : (index / (items.length - 1)) * 600,
    y: 175 - ((item.analysis?.score || 0) / 100) * 150,
  }));
  const line = points.map(({ x, y }, index) => `${index ? 'L' : 'M'}${x} ${y}`).join(' ');
  const area = `${line} L${points.at(-1).x} 190 L${points[0].x} 190 Z`;
  return <div className="analytics-chart">
    <div className="chart-y-labels"><span>100</span><span>75</span><span>50</span><span>25</span></div>
    <svg viewBox="0 0 600 190" role="img" aria-label="Resume score rising from 58 to 89 percent over six months" preserveAspectRatio="none">
      <defs><linearGradient id="score-fill" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="#20ad81" stopOpacity=".2" /><stop offset="100%" stopColor="#20ad81" stopOpacity="0" /></linearGradient></defs>
      <path className="chart-area" d={area} />
      <path className="chart-line" d={line} />
      {points.map((point, index) => <circle key={`${point.x}-${index}`} cx={point.x} cy={point.y} r="4" className="chart-point" />)}
    </svg>
    <div className="chart-x-labels">{items.map((item) => <span key={item.id}>{new Date(item.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</span>)}</div>
    <span className="chart-current-score">{items.at(-1).analysis?.score || 0}%</span>
  </div>;
}

function AssistantMessage({ text }) {
  const lines = String(text || '').split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  const blocks = [];
  let list = [];
  let listType = null;
  const flushList = () => { if (list.length) blocks.push({ type: listType, items: list }); list = []; listType = null; };
  lines.forEach((line) => {
    const match = line.match(/^[-*]\s+(.+)|^\d+[.)]\s+(.+)/);
    const heading = line.match(/^#{1,3}\s+(.+)/);
    if (match) {
      const type = match[1] ? 'ul' : 'ol';
      if (listType && listType !== type) flushList();
      listType = type;
      list.push(match[1] || match[2]);
    } else { flushList(); blocks.push({ type: heading ? 'heading' : 'paragraph', text: heading ? heading[1] : line }); }
  });
  flushList();
  const inline = (value) => value.split(/(\*\*[^*]+\*\*)/g).map((part, index) => part.startsWith('**') && part.endsWith('**') ? <strong key={index}>{part.slice(2, -2)}</strong> : <React.Fragment key={index}>{part}</React.Fragment>);
  return <div className="assistant-rich-message">{blocks.map((block, index) => block.type === 'heading' ? <h3 key={index}>{inline(block.text)}</h3> : block.type === 'ul' || block.type === 'ol' ? React.createElement(block.type, { key: index }, block.items.map((item, itemIndex) => <li key={itemIndex}>{inline(item)}</li>)) : <p key={index}>{inline(block.text)}</p>)}</div>;
}

function CareerAssistant({ navigate, notify, user }) {
  const [messages, setMessages] = useState([{ from: 'assistant', text: 'Hi! I’m your AI career assistant. I can help improve your resume, find your next role, prepare for interviews, and plan your career. What would you like help with?' }]);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const sendMessage = async (text = draft) => {
    const question = text.trim();
    if (!question || sending) return;
    setMessages((current) => [...current, { from: 'user', text: question }]);
    setDraft('');
    setSending(true);
    try {
      const result = await apiRequest('/interview/assistant', { method: 'POST', body: JSON.stringify({ message: question, role: 'the user target role' }) });
      setMessages((current) => [...current, { from: 'assistant', text: result.message }]);
    } catch (error) {
      notify(error.message || 'Could not get an AI assistant response. Please try again.');
      setMessages((current) => [...current, { from: 'assistant', text: 'I could not reach the AI service. Please try again in a moment.' }]);
    } finally {
      setSending(false);
    }
    return;
    setMessages((current) => [...current, { from: 'user', text: question }, { from: 'assistant', text: 'A great next step is to tailor your resume to the role, lead with measurable results, and highlight the skills that match the job description. I can help you take it further—would you like to review your resume, find matching jobs, or practice interview questions?' }]);
    setDraft('');
  };
  return <>
    <PageHeading eyebrow="YOUR PERSONAL CAREER COACH" title="AI career assistant" subtitle="Ask anything about your job search, resume, interviews, or next career move." />
    <div className="assistant-layout"><Card className="assistant-chat"><div className="assistant-chat-header"><span className="assistant-avatar">✦</span><span><b>Your career copilot</b><small><i /> Ready to help</small></span><button className="text-link" onClick={() => setMessages([{ from: 'assistant', text: 'Fresh start! What would you like help with today?' }])}>New conversation</button></div><div className="assistant-messages" aria-live="polite">{messages.map((message, index) => <div className={`chat-message ${message.from === 'user' ? 'chat-user' : 'chat-assistant'}`} key={`${message.from}-${index}`}><span className="chat-avatar">{message.from === 'user' ? userInitials(user?.name) : '✦'}</span>{message.from === 'assistant' ? <AssistantMessage text={message.text} /> : <p>{message.text}</p>}</div>)}</div><div className="assistant-prompts"><span>Try asking</span>{['How can I improve my resume?', 'Compare my resume with a job description', 'Help me prepare for an interview'].map((prompt) => <button key={prompt} onClick={() => sendMessage(prompt)}>{prompt} →</button>)}</div><form className="assistant-input" onSubmit={(event) => { event.preventDefault(); sendMessage(); }}><input aria-label="Message your career assistant" value={draft} onChange={(event) => setDraft(event.target.value)} placeholder="Ask me anything about your career..." /><button type="submit" aria-label="Send message" disabled={!draft.trim()}>↑</button></form><small className="assistant-disclaimer">AI can make mistakes. Review suggestions before using them.</small></Card><div className="assistant-sidebar"><Card><div className="section-title"><div><h2>What I can help with</h2><p>Your personal career toolkit.</p></div></div>{[['▤','Resume review','Get targeted feedback and ATS tips','/analysis'],['⌕','Compare a role','Match your resume to a job description','/job-match'],['◉','Interview practice','Build confidence with mock questions','/mock-interview'],['▣','Resume design','Explore professional templates','/templates']].map(([icon,title,detail,path]) => <button className="assistant-tool" key={title} onClick={() => navigate(path)}><span>{icon}</span><span><b>{title}</b><small>{detail}</small></span><i>›</i></button>)}</Card><Card className="assistant-insight"><span>✦</span><b>Your profile insight</b><p>Your experience with React and TypeScript is in high demand. Add quantified project outcomes to stand out.</p><button className="text-link" onClick={() => navigate('/suggestions')}>See suggestions →</button></Card></div></div>
  </>;
}

function MockInterview({ notify }) {
  const [started, setStarted] = useState(false);
  const [difficulty, setDifficulty] = useState('medium');
  const [round, setRound] = useState('mixed');
  const [answer, setAnswer] = useState('');
  const [question, setQuestion] = useState(0);
  const [questions, setQuestions] = useState([]);
  const [questionLoading, setQuestionLoading] = useState(true);
  const [feedback, setFeedback] = useState({ strengths: [], improvements: [] });
  const [attempted, setAttempted] = useState(0);
  const [loading, setLoading] = useState(false);
  const loadQuestions = async () => {
    setQuestionLoading(true);
    setQuestions([]);
    setQuestion(0);
    setAnswer('');
    setFeedback(null);
    setAttempted(0);
    try {
      const result = await apiRequest('/interview/questions', { method: 'POST', body: JSON.stringify({ role: 'Senior Product Designer', difficulty, round }) });
      setQuestions(Array.isArray(result.questions) ? result.questions : []);
      setQuestion(0);
      setAnswer('');
      setFeedback(null);
      setAttempted(0);
    } catch (error) {
      setQuestions([]);
      notify(error.message || 'Could not generate interview questions. Please try again.');
    } finally { setQuestionLoading(false); }
  };
  const questionsRequested = useRef(false);
  useEffect(() => {
    if (!questionsRequested.current) {
      questionsRequested.current = true;
      loadQuestions();
    }
  }, []);
  const submitAnswer = async () => {
    if (!started) { notify('Click Start practice before submitting an answer.'); return; }
    if (question >= questions.length || !questions.length) { notify('This session is complete. Start a new question set to continue.'); return; }
    if (!answer.trim()) { notify('Write a short answer before requesting feedback.'); return; }
    setLoading(true);
    try {
      const result = await apiRequest('/interview/feedback', { method: 'POST', body: JSON.stringify({ question: questions[question], answer, role: 'Senior Product Designer' }) });
      setFeedback({ ...result, strengths: Array.isArray(result.strengths) ? result.strengths : [], improvements: Array.isArray(result.improvements) ? result.improvements : [] });
      setAttempted((current) => current + 1);
      setQuestion((current) => Math.min(current + 1, questions.length));
      setAnswer('');
    } catch (error) { notify(error.message || 'Could not get AI feedback. Please try again.'); }
    finally { setLoading(false); }
  };
  return <>
    <PageHeading eyebrow="PRACTICE WITH CONFIDENCE" title="Mock interview" subtitle="Get role-specific questions and AI feedback." action={<Button variant="secondary" disabled={questionLoading} onClick={() => { setStarted(false); loadQuestions(); }}>New AI question set</Button>} />
    <InterviewSettings difficulty={difficulty} setDifficulty={setDifficulty} round={round} setRound={setRound} />
    <div className="mock-interview-layout"><div className="mock-interview-main"><Card className="mock-video-card"><div className="mock-video-toolbar"><span>{started ? '● SESSION IN PROGRESS' : 'READY WHEN YOU ARE'}</span><span>Senior Product Designer · Practice interview</span></div><div className="mock-video-stage"><div className="interviewer-avatar">AM</div><span className="interviewer-name">Alex Morgan <small>AI interviewer</small></span><div className="video-controls"><button disabled={questionLoading || !questions.length} className={started ? 'end-session' : 'start-session'} onClick={() => { setStarted(!started); if (started) notify('Practice session ended.'); }}>{started ? 'End session' : '▶ Start practice'}</button></div></div><div className="mock-question"><span>{question >= questions.length && questions.length ? 'SESSION COMPLETE' : `QUESTION ${question + 1} OF ${questions.length}`}</span><b>{questions[question] || (questionLoading ? 'Generating your AI interview question...' : question >= questions.length && questions.length ? 'You completed all 10 questions. Start a new set to practice again.' : 'Start a new session to generate questions.')}</b><p>{started ? 'Take a moment to organize your thoughts, then share your answer.' : 'Start the session when you’re ready to answer.'}</p></div><label className="field-label">Your answer<textarea rows="4" disabled={!started || questionLoading || question >= questions.length} value={answer} onChange={(event) => setAnswer(event.target.value)} placeholder="Type your response here, or practice speaking out loud..." /></label><VoiceAnswerTools text={questions[question] || "Interview question"} onTranscript={(transcript) => setAnswer((current) => current.trim() ? `${current.trim()} ${transcript}` : transcript)} notify={notify} disabled={questionLoading || !started || question >= questions.length} /><div className="mock-answer-actions"><Button variant="secondary" disabled={loading || questionLoading || !started || !questions.length || question >= questions.length} onClick={() => { setQuestion((current) => Math.min(current + 1, questions.length)); setAnswer(''); setFeedback(null); }}>Skip question</Button><Button disabled={loading || questionLoading || !started || !questions.length || question >= questions.length} onClick={submitAnswer}>{loading ? 'Getting AI feedback...' : 'Get AI feedback'}</Button></div></Card></div><div className="mock-feedback-column"><Card><div className="section-title"><div><h2>Interview readiness</h2><p>Your practice session overview.</p></div></div><div className="mock-score-ring"><ProgressRing score={feedback?.score || 0} label="Latest score" /></div><div className="mock-feedback-list"><b>AI feedback</b><p>{feedback ? `${feedback.provider} feedback (${feedback.score}/100): ${feedback.feedback}` : 'Your personalized feedback will appear here after you submit an answer.'}</p>{feedback?.strengths.map((item) => <span key={item}>Strength: {item}</span>)}{feedback?.improvements.map((item) => <span key={item}>Try next: {item}</span>)}</div></Card><Card className="mock-tip-card"><b>✦ Practice tip</b><p>Use the STAR method to structure a clear answer: Situation, Task, Action, and Result.</p></Card></div></div>
  </>;
}

function Profile({ notify, user }) {
  const [details, setDetails] = useSavedState('cv-insights-profile-details', {
    phone: '',
    location: '',
    title: '',
    experience: 'Select experience',
  });
  const update = (field, value) => setDetails((current) => ({ ...current, [field]: value }));
  return <>
    <PageHeading eyebrow="ACCOUNT" title="Profile & settings" subtitle="Manage your personal information, career goals, and preferences." />
    <div className="profile-tabs"><button className="active">Profile</button><button onClick={()=>notify('Account settings are available in the Settings page.')}>Account</button><button onClick={()=>notify('Notification preferences saved.')}>Notifications</button><button onClick={()=>notify('Privacy settings opened.')}>Privacy</button></div>
    <div className="profile-layout"><Card className="profile-card"><div className="section-title"><div><h2>Personal information</h2><p>Name and email come from your account. Other details save in this browser.</p></div></div><div className="profile-avatar-row"><div className="avatar avatar-large">{userInitials(user?.name)}</div><div><b>{user?.name || 'Your account'}</b><span>{user?.email || 'Loading account...'}</span></div></div><div className="builder-fields"><label className="field-label">Full name<input value={user?.name || ''} readOnly /></label><label className="field-label">Email address<input value={user?.email || ''} readOnly /></label><label className="field-label">Phone number<input value={details.phone} onChange={(event) => update('phone', event.target.value)} /></label><label className="field-label">Location<input value={details.location} onChange={(event) => update('location', event.target.value)} /></label><label className="field-label">Current job title<input value={details.title} onChange={(event) => update('title', event.target.value)} /></label><label className="field-label">Years of experience<select value={details.experience} onChange={(event) => update('experience', event.target.value)}><option>Select experience</option><option>0–2 years</option><option>3–4 years</option><option>5–8 years</option><option>9+ years</option></select></label></div><div className="profile-save"><span className="save-state saved">✓ Saved in this browser</span></div></Card><div className="profile-side"><Card><div className="section-title"><div><h2>Skills</h2><p>Help us personalize your suggestions.</p></div><button className="text-link" onClick={()=>notify('Add skills in the Resume Builder to include them in your resume.')}>＋ Add</button></div><KeywordTags values={['Product design','Figma','User research','Prototyping','Design systems']} /></Card><Card><div className="section-title"><div><h2>Career preferences</h2><p>What are you looking for?</p></div></div><label className="field-label">Preferred role<input value={details.preferredRole || ''} onChange={(event) => update('preferredRole', event.target.value)} /></label><label className="field-label">Preferred work style<select value={details.workStyle || 'Select work style'} onChange={(event) => update('workStyle', event.target.value)}><option>Select work style</option><option>Remote</option><option>Hybrid</option><option>On-site</option></select></label><label className="field-label">Job search status<select value={details.jobStatus || 'Select status'} onChange={(event) => update('jobStatus', event.target.value)}><option>Select status</option><option>Actively looking</option><option>Open to offers</option><option>Not looking</option></select></label></Card></div></div>
  </>;
}

function Settings({ notify: notifyParent, user, onAccountDeleted }) {
  const [deleting, setDeleting] = useState(false);
  const deleteAccount = async () => {
    if (deleting || !window.confirm('Delete your account and all uploaded resumes permanently? This cannot be undone.')) return;
    setDeleting(true);
    try {
      await apiRequest('/auth/account', { method: 'DELETE' });
      onAccountDeleted();
    } catch (error) {
      notify(error.message || 'Could not delete your account. Please try again.');
      setDeleting(false);
    }
  };
  const notify = (message) => {
    if (message === 'Contact support to permanently delete your account.') {
      deleteAccount();
      return;
    }
    notifyParent(message);
  };
  return <>
    <PageHeading eyebrow="ACCOUNT" title="Settings" subtitle="Choose how CV Insights works for you." />
    <div className="settings-layout"><Card><div className="section-title"><div><h2>Preferences</h2><p>Customize your workspace experience.</p></div></div><SettingRow title="Email notifications" detail="Get updates about your analysis and career activity." defaultChecked /><SettingRow title="Weekly career digest" detail="A weekly summary of your career progress and suggestions." defaultChecked /><SettingRow title="Product updates" detail="Hear about new features and improvements." /><SettingRow title="Keep resume history" detail="Save your previous resume analyses to your account." defaultChecked /><div className="profile-save"><Button onClick={()=>notify('Settings saved successfully.')}>Save preferences</Button></div></Card><Card><div className="section-title"><div><h2>Account security</h2><p>Manage your sign-in and account details.</p></div></div><div className="security-row"><span className="security-icon">♙</span><div><b>Password</b><span>Last updated 3 months ago</span></div><button onClick={()=>notify('Password reset link sent to your email.')}>Change password →</button></div><div className="security-row"><span className="security-icon">✉</span><div><b>Email address</b><span>{user?.email || 'Sign in to view your email'}{user?.email && ' · Verified'}</span></div><span className="verified">✓ Verified</span></div><div className="danger-zone"><b>Delete account</b><p>Permanently remove your account and all associated data.</p><Button variant="danger" onClick={()=>notify('Contact support to permanently delete your account.')}>Delete account</Button></div></Card></div>
  </>;
}
function SettingRow({ title, detail, defaultChecked = false }) {
  const [checked, setChecked] = useSavedState(`cv-insights-setting-${title}`, defaultChecked);
  return <div className="setting-row"><div><b>{title}</b><span>{detail}</span></div><button role="switch" aria-checked={checked} className={`switch ${checked?'on':''}`} onClick={()=>setChecked(!checked)}><i/></button></div>;
}

function ProfileSetup({ navigate, notify }) {
  const [preferences, setPreferences] = useSavedState('cv-insights-career-profile', { role: '', experience: '', skills: '' });
  const update = (field, value) => setPreferences((current) => ({ ...current, [field]: value }));
  const continueSetup = () => {
    if (!preferences.role.trim() || !preferences.experience) {
      notify('Add your target role and experience level to continue.');
      return;
    }
    notify('Career preferences saved in this browser.');
    navigate('/dashboard');
  };
  return <><PageHeading eyebrow="GETTING STARTED · 2 OF 3" title="Let’s personalize your experience" subtitle="Tell us a little about your goals so we can tailor your career workspace." /><Card className="setup-card"><div className="builder-fields"><label className="field-label">What role are you looking for?<input placeholder="e.g. Product Designer" value={preferences.role} onChange={(event) => update('role', event.target.value)} /></label><label className="field-label">Experience level<select value={preferences.experience} onChange={(event) => update('experience', event.target.value)}><option value="">Select your experience</option><option>Entry level</option><option>Mid level</option><option>Senior</option></select></label><label className="field-label field-full">Which skills do you want to highlight?<input placeholder="Add skills separated by commas" value={preferences.skills} onChange={(event) => update('skills', event.target.value)} /></label></div><div className="builder-footer"><Button variant="secondary" onClick={()=>navigate('/dashboard')}>Skip for now</Button><Button onClick={continueSetup}>Continue →</Button></div></Card></>;
}

function SplashPage({ navigate }) {
  useEffect(() => {
    const timeout = window.setTimeout(() => navigate('/home'), 2600);
    return () => window.clearTimeout(timeout);
  }, [navigate]);

  return <div className="auth-shell reference-splash-shell"><section className="reference-splash">
    <div className="reference-splash-brand">
      <svg className="reference-brand-mark" viewBox="0 0 92 82" role="img" aria-label="CV Insights logo">
        <path d="M13 29 46 12l33 17-33 17z" fill="#183b7a" />
        <path d="M22 33v34c0 4 3 7 7 7h35c4 0 7-3 7-7V33" fill="#fff" stroke="#183b7a" strokeWidth="5" />
        <path d="M38 44h17M38 54h13M38 64h9" stroke="#2673df" strokeWidth="4" strokeLinecap="round" />
        <path d="M69 47v24M77 40v31" stroke="#24b98b" strokeWidth="5" strokeLinecap="round" />
        <path d="M37 17 46 7l10 11" fill="none" stroke="#183b7a" strokeWidth="4" strokeLinejoin="round" />
      </svg>
      <strong>CVInsights</strong>
      <span>Build <i /> Analyze <i /> Grow</span>
    </div>
    <div className="reference-splash-copy"><h1>Your AI-Powered<br />Career Companion</h1><p>Build your future with confidence.</p></div>
    <div className="splash-loading" role="status"><span>Preparing your career workspace…</span><i /></div>
    <button className="splash-skip" onClick={() => navigate('/home')}>Continue now →</button>
  </section></div>;
}

function LandingPage({ navigate }) {
  const features = [
    { title: 'Accurate Match Score', desc: 'Know exactly how well your resume matches the job.', icon: '◎' },
    { title: 'Actionable Suggestions', desc: 'Get personalized tips to improve your resume.', icon: '✦' },
    { title: 'Polished Templates', desc: 'Present your experience with a professional design.', icon: '⚡' },
    { title: 'ATS Friendly', desc: 'Build a resume that works with recruiter screening systems.', icon: '📄' },
    { title: 'Interview Practice', desc: 'Prepare clear, confident answers for your next interview.', icon: '◉' },
  ];

  return (
    <div className="landing-page">
      <header className="landing-header">
        <a className="landing-brand" href="#home" onClick={(e) => { e.preventDefault(); navigate('/home'); }}>
          <span className="landing-brand-mark">CV</span>
          <span>
            <b>CV-Insights</b>
            <small>AI Career Copilot</small>
          </span>
        </a>
        <nav className="landing-nav">
          <a href="#home" className="active">Home</a>
          <a href="#features">Features</a>
          <a href="/app/upload" onClick={(e) => { e.preventDefault(); navigate('/upload'); }}>Resume Analyzer</a>
          <a href="/app/templates" onClick={(e) => { e.preventDefault(); navigate('/templates'); }}>Templates</a>
        </nav>
        <div className="landing-header-actions">
          <button className="landing-signin" onClick={() => navigate('/login')}>Login</button>
          <Button onClick={() => navigate('/signup')}>Get Started</Button>
        </div>
      </header>

      <main>
        <section className="landing-hero" id="home">
          <div className="hero-pill-badge">
            <span>✦</span> AI POWERED CAREER ASSISTANT
          </div>
          <h1 className="hero-headline">
            Turn Your Resume <span>Into Opportunities</span>
          </h1>
          <p className="hero-subhead">
            CV-Insights analyzes your resume against job descriptions using AI, gives you a match score, finds skill gaps, and provides actionable suggestions to help you get hired faster.
          </p>
          <div className="hero-cta-group">
            <Button className="hero-cta-primary" onClick={() => navigate('/upload')}>
              Analyze Your Resume →
            </Button>
            <button className="hero-cta-secondary" onClick={() => navigate('/templates')}>
              Browse Resume Templates <span aria-hidden="true">→</span>
            </button>
          </div>

          <div className="hero-social-proof">
            <div className="proof-avatars">
              <span className="proof-avatar">JL</span>
              <span className="proof-avatar">AK</span>
              <span className="proof-avatar">SR</span>
              <span className="proof-avatar">+2k</span>
            </div>
            <span className="proof-text">
              <b>+2,500</b> students &amp; professionals already trust CV-Insights
            </span>
          </div>

          {/* 5-Card Feature Strip */}
          <div className="features-strip" id="features">
            {features.map((item) => (
              <div className="feature-strip-card" key={item.title}>
                <div className="feature-strip-icon">{item.icon}</div>
                <h4>{item.title}</h4>
                <p>{item.desc}</p>
              </div>
            ))}
          </div>

          {/* Metrics Bar */}
          <div className="landing-metrics-bar">
            <div className="metric-item">
              <span className="metric-icon purple">👥</span>
              <div className="metric-info">
                <strong>2,500+</strong>
                <span>Happy Users</span>
              </div>
            </div>
            <div className="metric-item">
              <span className="metric-icon blue">📄</span>
              <div className="metric-info">
                <strong>5,000+</strong>
                <span>Resumes Analyzed</span>
              </div>
            </div>
            <div className="metric-item">
              <span className="metric-icon cyan">🎯</span>
              <div className="metric-info">
                <strong>85%</strong>
                <span>Average Match Score</span>
              </div>
            </div>
            <div className="metric-item">
              <span className="metric-icon green">⚡</span>
              <div className="metric-info">
                <strong>3x</strong>
                <span>More Interview Calls</span>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="landing-footer" style={{ borderTop: '1px solid rgba(255,255,255,0.06)', padding: '24px 48px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <a className="landing-brand" href="#home" onClick={(e) => { e.preventDefault(); navigate('/home'); }}>
          <span className="landing-brand-mark" style={{ width: '28px', height: '28px', fontSize: '11px' }}>CV</span>
          <span style={{ fontSize: '14px' }}><b>CV-Insights</b></span>
        </a>
        <span style={{ fontSize: '14px', color: '#cbd5e1' }}>© 2026 CV-Insights. Powered by Advanced AI.</span>
        <button className="landing-signin" onClick={() => navigate('/login')}>Get Started Free →</button>
      </footer>
    </div>
  );
}

function AuthPage({ page, navigate, notify }) {
  const isSplash = page === 'splash' || page === 'intro';
  const isSignup = page === 'signup';
  const [showPassword, setShowPassword] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const submit = async (event) => {
    event.preventDefault();
    if (isSignup && name.trim().length < 2) return notify('Please enter your full name.');
    if (!email.includes('@')) return notify('Enter a valid email address to continue.');
    if (password.length < (isSignup ? 8 : 6)) {
      return notify(isSignup ? 'Your password must be at least 8 characters.' : 'Your password must be at least 6 characters.');
    }

    setSubmitting(true);
    try {
      const response = await apiRequest(isSignup ? '/auth/register' : '/auth/login', {
        method: 'POST',
        body: JSON.stringify(isSignup
          ? { name: name.trim(), email: email.trim(), password }
          : { email: email.trim(), password }),
      });
      saveAuthToken(response.token, isSignup || rememberMe);
      navigate(isSignup ? '/profile-setup' : '/dashboard');
    } catch (error) {
      notify(error.message);
    } finally {
      setSubmitting(false);
    }
  };
  if (isSplash) return <SplashPage navigate={navigate} />;
  return (
    <div className="auth-shell">
      <div className="auth-background-orb orb-left" />
      <div className="auth-background-orb orb-right" />
      <div className="auth-brand">
        <a className="brand" href="/" onClick={(event) => { event.preventDefault(); navigate('/'); }}>
          <span className="brand-mark">CV</span>
          <span className="brand-copy"><b>CV INSIGHTS</b><small>Your AI career copilot</small></span>
        </a>
      </div>
      <div className="auth-layout">
        <section className="auth-promo">
          <span className="auth-promo-badge"><i /> YOUR NEXT CHAPTER STARTS HERE</span>
          <h1>{isSignup ? 'Build a career that feels like you.' : 'Your next opportunity starts here.'}</h1>
          <p>Make your experience stand out with a personal career workspace designed to help you move forward.</p>
          <div className="auth-feature-list">
            <span><i>✦</i><b>Know your resume strengths</b><small>Get a clear view of your skills and opportunities.</small></span>
            <span><i>⌕</i><b>Find roles that fit you</b><small>Focus your search on your next best move.</small></span>
            <span><i>▣</i><b>Feel ready for interviews</b><small>Practice with guidance built around your goals.</small></span>
          </div>
          <div className="auth-quote"><span>“</span><p>Better resumes.<br />Brighter opportunities.</p></div>
          <div className="auth-trust-row"><span>✓ Made for your next step</span><span>✦ Career tools in one place</span></div>
        </section>
        <section className="auth-card">
          <div className="auth-card-topline"><span className="auth-card-mark">CV</span><span className="auth-secure-label">✦ YOUR CAREER, IN FOCUS</span></div>
          <h2>{isSignup ? 'Create your account' : 'Welcome back'}</h2>
          <p>{isSignup ? 'Create your free account and start building what’s next.' : 'Sign in to pick up where your career journey left off.'}</p>
          <form onSubmit={submit} className="auth-form">
            {isSignup && <label className="field-label">Full name<div className="auth-input"><span>♙</span><input placeholder="Alex Johnson" value={name} onChange={(event) => setName(event.target.value)} required /></div></label>}
            <label className="field-label">Email address<div className="auth-input"><span>✉</span><input type="email" placeholder="you@example.com" value={email} onChange={(event) => setEmail(event.target.value)} required /></div></label>
            <label className="field-label">Password<div className="auth-input"><span>♙</span><input type={showPassword ? 'text' : 'password'} placeholder="At least 6 characters" value={password} onChange={(event) => setPassword(event.target.value)} required /><button type="button" aria-label="Toggle password visibility" onClick={() => setShowPassword(!showPassword)}>{showPassword ? '◉' : '◎'}</button></div></label>
            {isSignup
              ? <label className="auth-terms"><input type="checkbox" required /> I agree to the <a href="#" onClick={(event) => event.preventDefault()}>Terms &amp; Conditions</a></label>
              : <div className="auth-options"><label><input type="checkbox" checked={rememberMe} onChange={(event) => setRememberMe(event.target.checked)} /> Remember me</label><button type="button" onClick={() => notify('Password reset is not available yet. Contact support or use your registered account credentials.')}>Forgot password?</button></div>}
            <Button type="submit" disabled={submitting}>{submitting ? 'Connecting…' : isSignup ? 'Create my free account' : 'Sign in to dashboard'} {!submitting && <span>→</span>}</Button>
          </form>
          <div className="auth-switch">{isSignup ? 'Already have an account?' : 'New to CV Insights?'} <button onClick={() => navigate(isSignup ? '/login' : '/signup')}>{isSignup ? 'Sign in' : 'Create an account'}</button></div>
        </section>
      </div>
      <div className="auth-footer">© 2026 CV Insights <span>Privacy</span><span>Terms</span></div>
    </div>
  );
}

class AppErrorBoundary extends React.Component {
  state = { error: null };

  static getDerivedStateFromError(error) {
    return { error };
  }

  render() {
    if (!this.state.error) return this.props.children;
    return <div className="app-error-fallback"><h1>CV Insights could not load this page</h1><p>Refresh the page and try again. If it continues, restart the frontend and backend servers.</p><button type="button" onClick={() => window.location.reload()}>Refresh page</button><details><summary>Technical details</summary><pre>{this.state.error.message}</pre></details></div>;
  }
}

export default function AppRoot() {
  return <AppErrorBoundary><App /></AppErrorBoundary>;
}
