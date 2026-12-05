import { useEffect, useMemo, useRef, useState } from "react";
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import {
  Activity, Award, BarChart3, Bell, ChevronRight, Crown, Flame, Gamepad2,
  Gauge, GraduationCap, Home, Keyboard, LayoutDashboard, Lock, LogOut, Medal,
  Moon, MoreHorizontal, Play, Settings, Shield, Sparkles, Sun, Trophy, User,
  Users, Zap,
} from "lucide-react";
import {
  loadAdminStats, loadLeaderboard, loadProfile, loadProgress, loadRooms,
  createRoom, joinRoom, login, logout, register, saveActivity, saveTestResult, updateProfile,
} from "./api";

type Page = "Dashboard" | "Typing Test" | "Practice Lessons" | "Typing Games" | "Multiplayer" | "Leaderboard" | "Statistics" | "Achievements" | "My Profile" | "Settings" | "Admin";
type TestResult = { wpm: number; accuracy: number; correct: number; errors: number; duration: number; date: string; keyErrors?: Record<string, number> };

const passages = [
  "The quiet rhythm of focused practice turns small daily efforts into remarkable progress. Keep your eyes on the words, your hands relaxed, and your mind steady.",
  "Technology connects people across cities and continents, making knowledge easier to share and ideas faster to grow. Good typing turns thoughts into action.",
  "A warm breeze moved across the empty field while the evening sun painted every cloud with gold. Every keystroke became a small step toward mastery.",
];

const navItems: { label: Page; icon: typeof Home }[] = [
  { label: "Dashboard", icon: LayoutDashboard }, { label: "Typing Test", icon: Keyboard },
  { label: "Practice Lessons", icon: GraduationCap }, { label: "Typing Games", icon: Gamepad2 },
  { label: "Multiplayer", icon: Users }, { label: "Leaderboard", icon: Trophy },
  { label: "Statistics", icon: BarChart3 }, { label: "Achievements", icon: Award },
];

export function calculateMetrics(correctCharacters: number, totalCharacters: number, elapsedSeconds: number) {
  const minutes = Math.max(elapsedSeconds / 60, 1 / 60);
  const wpm = Math.round(correctCharacters / 5 / minutes);
  const accuracy = totalCharacters ? Math.round((correctCharacters / totalCharacters) * 100) : 100;
  return { wpm: Math.max(0, wpm), accuracy: Math.min(100, accuracy) };
}

function App() {
  const [page, setPage] = useState<Page>("Dashboard");
  const [theme, setTheme] = useState<"dark" | "light">(() => (localStorage.getItem("tm-theme") as "dark" | "light") || "dark");
  const [history, setHistory] = useState<TestResult[]>(() => {
    try { return JSON.parse(localStorage.getItem("tm-history") || "[]"); } catch { return []; }
  });
  const [authOpen, setAuthOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [currentUser, setCurrentUser] = useState<{name:string;email:string;role:string}|null>(null);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem("tm-theme", theme);
  }, [theme]);

  useEffect(() => {
    if (!localStorage.getItem("tm-access-token")) return;
    Promise.all([loadProgress(), loadProfile()])
      .then(([{ results }, { user }]) => {
        if (results.length) setHistory(results.map(({ wpm, accuracy, correct, errors, duration, date }) => ({ wpm, accuracy, correct, errors, duration, date })).slice(-30));
        setCurrentUser(user);
      })
      .catch(() => {});
  }, []);

  const saveResult = (result: TestResult) => {
    setHistory(prev => {
      const next = [...prev, result].slice(-30);
      localStorage.setItem("tm-history", JSON.stringify(next));
      return next;
    });
    if (localStorage.getItem("tm-access-token")) {
      saveTestResult(result).catch(() => {});
    }
  };

  return (
    <div className="app-shell">
      {sidebarOpen && <button className="backdrop" aria-label="Close menu" onClick={() => setSidebarOpen(false)} />}
      <aside className={`sidebar ${sidebarOpen ? "open" : ""}`}>
        <button className="brand" onClick={() => setPage("Dashboard")}>
          <span className="brand-mark"><Keyboard size={21} /></span>
          <span><strong>TYPE</strong>MASTER</span>
        </button>
        <div className="nav-label">MAIN MENU</div>
        <nav>
          {navItems.map(({ label, icon: Icon }) => (
            <button key={label} className={`nav-item ${page === label ? "active" : ""}`} onClick={() => { setPage(label); setSidebarOpen(false); }}>
              <Icon size={18} /><span>{label}</span>
              {label === "Typing Games" && <span className="nav-badge">NEW</span>}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          {(["My Profile", "Settings", "Admin"] as Page[]).map((label) => (
            <button key={label} className={`nav-item ${page === label ? "active" : ""}`} onClick={() => { setPage(label); setSidebarOpen(false); }}>
              {label === "My Profile" ? <User size={18} /> : label === "Settings" ? <Settings size={18} /> : <Shield size={18} />}
              <span>{label}</span>
            </button>
          ))}
        </div>
      </aside>

      <main className="main">
        <header className="topbar">
          <button className="icon-button menu-button" onClick={() => setSidebarOpen(true)} aria-label="Open menu"><MoreHorizontal /></button>
          <div>
            <div className="eyebrow">MONDAY, DECEMBER 1</div>
            <h1>{page}</h1>
          </div>
          <div className="top-actions">
            <button className="icon-button" onClick={() => setTheme(theme === "dark" ? "light" : "dark")} aria-label="Toggle theme">
              {theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
            </button>
            <button className="icon-button notification" aria-label="Notifications"><Bell size={18} /><span /></button>
            <button className="avatar" onClick={() => setAuthOpen(true)} title={currentUser?.name || "Sign in"}>
              {currentUser ? currentUser.name.split(/\s+/).map(part=>part[0]).join("").slice(0,2).toUpperCase() : "?"}
            </button>
          </div>
        </header>

        <div className="content">
          {page === "Dashboard" && <Dashboard history={history} onNavigate={setPage} />}
          {page === "Typing Test" && <TypingTest onSave={saveResult} />}
          {page === "Practice Lessons" && <Lessons />}
          {page === "Typing Games" && <Games />}
          {page === "Multiplayer" && <Multiplayer />}
          {page === "Leaderboard" && <Leaderboard />}
          {page === "Statistics" && <Statistics history={history} />}
          {page === "Achievements" && <Achievements history={history} />}
          {page === "My Profile" && <Profile />}
          {page === "Settings" && <SettingsPanel />}
          {page === "Admin" && <Admin />}
        </div>
      </main>
      {authOpen && <AuthModal onClose={() => setAuthOpen(false)} />}
    </div>
  );
}

function Dashboard({ history, onNavigate }: { history: TestResult[]; onNavigate: (page: Page) => void }) {
  const best = history.length ? Math.max(...history.map(x => x.wpm)) : 0;
  const avgWpm = history.length ? Math.round(history.reduce((n, x) => n + x.wpm, 0) / history.length) : 0;
  const avgAccuracy = history.length ? Math.round(history.reduce((n, x) => n + x.accuracy, 0) / history.length) : 0;
  const practiceMinutes = history.reduce((total, result) => total + result.duration, 0) / 60;
  return (
    <>
      <section className="hero-grid">
        <div className="welcome-card">
          <div>
            <span className="status-pill"><span /> READY TO PRACTICE</span>
            <h2>Ready to set a new record?</h2>
            <p>Take a focused 60-second test and see how far your speed can go.</p>
            <button className="primary" onClick={() => onNavigate("Typing Test")}><Play size={16} fill="currentColor" /> Start typing test</button>
          </div>
          <div className="speed-graphic"><Gauge size={74} /><div><strong>{best}</strong><span>BEST WPM</span></div></div>
        </div>
        <div className="streak-card">
          <div className="streak-head"><span><Flame size={20} fill="currentColor" /> Practice streak</span><strong>{history.length ? "Active" : "Start today"}</strong></div>
          <div className="week-row">{["M","T","W","T","F","S","S"].map((d,i)=><div key={i} className={i < history.length ? "done" : ""}><span>{i < history.length ? "✓" : ""}</span><small>{d}</small></div>)}</div>
          <p>Personal best: <strong>{best} WPM</strong></p>
        </div>
      </section>
      <section className="stats-grid">
        <Metric icon={<Zap />} label="Average speed" value={`${avgWpm}`} unit="WPM" />
        <Metric icon={<Activity />} label="Accuracy" value={`${avgAccuracy}%`} unit="Saved tests" />
        <Metric icon={<Keyboard />} label="Tests completed" value={`${history.length}`} unit="All time" />
        <Metric icon={<ClockIcon />} label="Practice time" value={`${Math.floor(practiceMinutes)}m`} unit="All time" />
      </section>
      <section className="dashboard-grid">
        <div className="panel progress-panel">
          <div className="panel-head"><div><span className="panel-kicker">PERFORMANCE</span><h3>WPM Progress</h3></div><button className="period">This week <ChevronRight size={14} /></button></div>
          <div className="chart"><ResponsiveContainer width="100%" height="100%"><AreaChart data={history.slice(-7)}><defs><linearGradient id="wpm" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#8b5cf6" stopOpacity={0.35}/><stop offset="100%" stopColor="#8b5cf6" stopOpacity={0}/></linearGradient></defs><CartesianGrid stroke="var(--border)" vertical={false}/><XAxis dataKey="date" stroke="var(--muted)" fontSize={12}/><YAxis stroke="var(--muted)" fontSize={12}/><Tooltip/><Area type="monotone" dataKey="wpm" stroke="#8b5cf6" strokeWidth={3} fill="url(#wpm)"/></AreaChart></ResponsiveContainer></div>
        </div>
        <div className="panel quick-panel">
          <div className="panel-head"><div><span className="panel-kicker">CONTINUE</span><h3>Quick practice</h3></div></div>
          <button className="lesson-row" onClick={() => onNavigate("Practice Lessons")}><span className="lesson-icon purple"><Keyboard size={20}/></span><div><strong>Typing lessons</strong><small>{history.length ? "Continue from your saved progress" : "Start your first lesson"}</small><div className="progress"><span style={{width: history.length ? "100%" : "0%"}} /></div></div><ChevronRight size={17}/></button>
          <button className="lesson-row" onClick={() => onNavigate("Typing Games")}><span className="lesson-icon orange"><Gamepad2 size={20}/></span><div><strong>Typing games</strong><small>{history.length ? "Practice your speed" : "Complete a warm-up test"}</small><div className="progress"><span style={{width: history.length ? "100%" : "0%"}} /></div></div><ChevronRight size={17}/></button>
          <button className="text-button" onClick={() => onNavigate("Practice Lessons")}>View all lessons <ChevronRight size={15}/></button>
        </div>
      </section>
    </>
  );
}

function Metric({ icon, label, value, unit, trend }: { icon: React.ReactNode; label: string; value: string; unit: string; trend?: string }) {
  return <div className="metric-card"><span className="metric-icon">{icon}</span><div><small>{label}</small><strong>{value}</strong><span>{unit}</span></div>{trend && <em>{trend}</em>}</div>;
}
function ClockIcon() { return <Gauge />; }

function TypingTest({ onSave }: { onSave: (result: TestResult) => void }) {
  const [duration, setDuration] = useState(60);
  const [passageIndex, setPassageIndex] = useState(0);
  const [typed, setTyped] = useState("");
  const [elapsed, setElapsed] = useState(0);
  const [running, setRunning] = useState(false);
  const [finished, setFinished] = useState(false);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const passage = passages[passageIndex];

  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => setElapsed(e => {
      const next = e + 1;
      if (next >= duration) {
        setRunning(false);
        setFinished(true);
      }
      return next;
    }), 1000);
    return () => clearInterval(timer);
  }, [running, duration]);

  const correct = [...typed].filter((ch, i) => ch === passage[i]).length;
  const errors = typed.length - correct;
  const metrics = calculateMetrics(correct, typed.length, elapsed || 1);

  const restart = () => { setTyped(""); setElapsed(0); setRunning(false); setFinished(false); setTimeout(() => inputRef.current?.focus(), 0); };
  const keyErrors: Record<string, number> = {};
  [...typed].forEach((character, index) => {
    if (character !== passage[index]) {
      const expected = passage[index]?.toUpperCase() || "?";
      keyErrors[expected] = (keyErrors[expected] || 0) + 1;
    }
  });
  const save = () => onSave({ wpm: metrics.wpm, accuracy: metrics.accuracy, correct, errors, duration, date: "Today", keyErrors });

  useEffect(() => {
    if (finished) save();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [finished]);

  return (
    <div className="test-layout">
      <section className="test-panel">
        <div className="test-toolbar">
          <div className="duration-tabs">{[15,30,60,120].map(d => <button key={d} className={duration===d?"active":""} onClick={()=>{setDuration(d);restart();}}>{d<60?`${d}s`:d===60?"1 min":"2 min"}</button>)}</div>
          <button className="icon-button" onClick={restart} title="Restart">↻</button>
        </div>
        <div className="live-metrics"><div><strong>{metrics.wpm}</strong><span>WPM</span></div><div><strong>{metrics.accuracy}%</strong><span>ACCURACY</span></div><div><strong>{duration-elapsed}</strong><span>SECONDS</span></div></div>
        <div className="passage" onClick={()=>inputRef.current?.focus()}>
          {[...passage].map((ch,i) => <span key={i} className={i < typed.length ? (typed[i]===ch?"correct":"incorrect") : i===typed.length?"current":""}>{ch}</span>)}
        </div>
        <textarea
          ref={inputRef}
          className="typing-input"
          value={typed}
          disabled={finished}
          placeholder={running ? "Keep typing..." : "Click here or start typing"}
          onChange={(e) => {
            if (!running && !finished) setRunning(true);
            setTyped(e.target.value.slice(0, passage.length));
            if (e.target.value.length >= passage.length) { setRunning(false); setFinished(true); }
          }}
        />
        <div className="test-footer"><span>{typed.length} / {passage.length} characters</span><button className="secondary" onClick={()=>{restart();setPassageIndex((passageIndex+1)%passages.length);}}>New paragraph</button></div>
      </section>
      {finished && <section className="results-card"><span className="panel-kicker">TEST COMPLETE</span><h2>Your typing test results</h2><div className="result-score"><strong>{metrics.wpm}</strong><span>WPM</span></div><div className="result-grid"><div><strong>{metrics.accuracy}%</strong><span>Accuracy</span></div><div><strong>{correct}</strong><span>Correct words</span></div><div><strong>{errors}</strong><span>Errors</span></div></div><button className="primary" onClick={restart}>Try again</button></section>}
    </div>
  );
}

function Lessons() {
  const keys = ["`","1","2","3","4","5","6","7","8","9","0","-","=","Q","W","E","R","T","Y","U","I","O","P","[","]","\\","A","S","D","F","G","H","J","K","L",";","'","Z","X","C","V","B","N","M",",",".","/"];
  const levels = [
    ["Home row keys","asdf jkl;",true],["Top row keys","qwerty uiop",false],["Bottom row keys","zxcvbnm",false],
    ["Capital letters","A S D F",false],["Numbers","0123456789",false],
  ];
  const [active,setActive]=useState(0);
  const [completed,setCompleted]=useState<number[]>([]);
  useEffect(()=>{
    if(!localStorage.getItem("tm-access-token")) return;
    loadProgress().then(({progress})=>{
      const saved=Array.isArray(progress.completedLessons)
        ? progress.completedLessons.filter((value): value is number => typeof value==="number")
        : [];
      setCompleted(saved);
    }).catch(()=>{});
  },[]);
  const choose=(index:number,open:boolean)=>{
    if(!open) return;
    setActive(index);
  };
  const complete=()=>{
    if(completed.includes(active)) return;
    setCompleted(items=>[...items,active]);
    if(localStorage.getItem("tm-access-token")) saveActivity("lesson",25,active).catch(()=>{});
  };
  return <div className="lessons-layout"><section className="panel"><div className="panel-head"><div><span className="panel-kicker">BEGINNER COURSE</span><h3>Typing lessons</h3></div><span className="xp-pill">{completed.length*25} XP</span></div><div className="lesson-list">{levels.map(([title,keysText,open],i)=><button key={String(title)} className={`course-row ${active===i?"active":""}`} onClick={()=>choose(i,Boolean(open))}><span className="course-number">{open?<GraduationCap size={18}/>:<Lock size={16}/>}</span><div><strong>{title}</strong><small>{keysText as string}</small></div>{completed.includes(i)&&<span className="course-progress">DONE</span>}</button>)}</div></section><section className="panel keyboard-panel"><div className="panel-head"><div><span className="panel-kicker">{`LESSON ${active+1}`}</span><h3>{String(levels[active][0])}</h3></div></div><div className="practice-word">{levels[active][1]}</div><div className="virtual-keyboard">{keys.map(k=><span key={k} className={["A","S","D","F","J","K","L",";"].includes(k)? "home-key":""}>{k}</span>)}</div><button className="primary" onClick={complete} style={{margin:"18px auto 0",display:"flex"}}>{completed.includes(active)?"Completed":"Complete lesson"}</button></section></div>;
}

function Games() {
  const games=[
    ["Typing Race","Race to the finish","Racing",Trophy,"purple"],
    ["Word Falling","Stop the falling words","Arcade",Zap,"orange"],
    ["Zombie Typing","Survive the horde","Action",Flame,"red"],
    ["Space Typing","Defend the galaxy","Shooter",Sparkles,"blue"],
  ] as const;
  const [play,setPlay]=useState<string|null>(null);
  if(play) return <div className="game-arena"><button className="secondary" onClick={()=>setPlay(null)}>← Back to games</button><WordGame title={play}/></div>;
  return <div className="games-grid">{games.map(([name,desc,tag,Icon,color])=><article className="game-card" key={name}><div className={`game-art ${color}`}><Icon size={68}/><span>{tag}</span></div><div className="game-info"><h3>{name}</h3><p>{desc}</p><button className="primary" onClick={()=>setPlay(name)}>Play now</button></div></article>)}</div>;
}

function WordGame({title}:{title:string}) {
  const words=["focus","speed","swift","keyboard","master","rhythm","practice"];
  const [word,setWord]=useState(0); const [value,setValue]=useState(""); const [score,setScore]=useState(0); const [time,setTime]=useState(30);
  useEffect(()=>{const t=setInterval(()=>setTime(x=>Math.max(0,x-1)),1000);return()=>clearInterval(t)},[]);
  useEffect(()=>{
    if(time!==0 || score<=0) return;
    if(localStorage.getItem("tm-access-token")) saveActivity("game",Math.min(score,100)).catch(()=>{});
  },[time,score]);
  const submit=(e:string)=>{setValue(e);if(e===words[word%words.length]){setScore(s=>s+10);setWord(w=>w+1);setValue("");}};
  return <section className="word-game"><span>{title}</span><div className="game-score"><strong>{score}</strong><small>POINTS</small><strong>{time}s</strong></div><div className="target-word">{time?words[word%words.length]:"Time!"}</div><input value={value} disabled={!time} onChange={e=>submit(e.target.value)} placeholder="Type the word..." autoFocus/></section>;
}

function Multiplayer() {
  const [rooms,setRooms]=useState<{id:string;name:string;duration:number;players:unknown[]}[]>([]);
  const [name,setName]=useState("");
  const [message,setMessage]=useState("");
  useEffect(()=>{
    if(!localStorage.getItem("tm-access-token")) { setMessage("Sign in to create or join rooms."); return; }
    loadRooms().then(({rooms})=>setRooms(rooms)).catch(err=>setMessage(err instanceof Error?err.message:"Unable to load rooms"));
  },[]);
  const create=async()=>{
    if(!name.trim()) return;
    try { await createRoom(name.trim()); setName(""); setRooms(prev=>[{id:"pending",name:name.trim(),duration:60,players:[{}]},...prev]); } catch(err){setMessage(err instanceof Error?err.message:"Unable to create room");}
  };
  const join=async(id:string)=>{
    try { await joinRoom(id); setMessage("Joined room"); } catch(err){setMessage(err instanceof Error?err.message:"Unable to join room");}
  };
  return <div className="multiplayer-layout"><section className="panel lobby"><div className="panel-head"><div><span className="panel-kicker">LIVE ARENA</span><h3>Typing battles</h3></div></div><div className="room-create"><input value={name} onChange={e=>setName(e.target.value)} placeholder="Room name"/><button className="primary" onClick={create}>Create room</button></div>{rooms.map(room=><div className="room-row" key={room.id}><div className="room-avatars"><span>{room.name.slice(0,2).toUpperCase()}</span></div><div><strong>{room.name}</strong><small>{room.players.length}/8 players · {room.duration} sec</small></div><button className="secondary" disabled={room.id==="pending"} onClick={()=>join(room.id)}>Join</button></div>)}{!rooms.length&&<p className="empty-state">No live rooms yet.</p>}{message&&<p className="auth-error">{message}</p>}</section><section className="panel practice-match"><Users size={42}/><h3>Quick match</h3><p>Room matching is available through the live arena.</p></section></div>;
}

function Leaderboard() {
  const [rows,setRows]=useState<{rank:number;name:string;wpm:number;accuracy:number}[]>([]);
  const [error,setError]=useState("");
  useEffect(()=>{
    loadLeaderboard().then(({rows})=>setRows(rows)).catch(err=>setError(err instanceof Error?err.message:"Unable to load leaderboard"));
  },[]);
  return <section className="panel leaderboard-panel"><div className="panel-head"><div><span className="panel-kicker">GLOBAL RANKINGS</span><h3>Leaderboard</h3></div></div>{error&&<p className="auth-error">{error}</p>}{rows.length?<div className="rank-table">{rows.map(row=><div className="rank-row" key={row.rank}><b>{row.rank}</b><span className="rank-avatar">{row.name.split(/\s+/).map(part=>part[0]).join("").slice(0,2).toUpperCase()}</span><strong>{row.name}</strong><span>{row.wpm} <small>WPM</small></span><span>{row.accuracy}% <small>accuracy</small></span></div>)}</div>:<p className="empty-state">Complete a typing test to enter the leaderboard.</p>}</section>;
}

function Statistics({history}:{history:TestResult[]}) {
  const keyTotals = history.reduce<Record<string,number>>((totals,result)=>{
    Object.entries(result.keyErrors || {}).forEach(([key,count])=>{ totals[key]=(totals[key]||0)+count; });
    return totals;
  },{});
  const weakestKeys=Object.entries(keyTotals).sort((a,b)=>b[1]-a[1]).slice(0,5);
  return <div className="statistics-grid"><section className="panel"><div className="panel-head"><div><span className="panel-kicker">ACCURACY</span><h3>Accuracy trend</h3></div></div>{history.length?<div className="chart"><ResponsiveContainer width="100%" height="100%"><BarChart data={history.slice(-7)}><CartesianGrid stroke="var(--border)" vertical={false}/><XAxis dataKey="date" stroke="var(--muted)"/><YAxis stroke="var(--muted)" domain={[0,100]} /><Tooltip/><Bar dataKey="accuracy" fill="#37c6a4" radius={[5,5,0,0]}/></BarChart></ResponsiveContainer></div>:<p className="empty-state">Complete a typing test to see your accuracy trend.</p>}</section><section className="panel"><div className="panel-head"><div><span className="panel-kicker">CONSISTENCY</span><h3>Most missed keys</h3></div></div>{weakestKeys.length?<div className="key-stats">{weakestKeys.map(([key,count])=>{const relative=Math.max(10,Math.min(100,count*20));return <div key={key}><span>{key}</span><div><strong>{count} misses</strong><div className="progress"><span style={{width:`${relative}%`}} /></div></div></div>;})}</div>:<p className="empty-state">Mistyped keys will appear here.</p>}</section></div>;
}

function Achievements({history}:{history:TestResult[]}) {
  const achievements=[["First Step","Complete your first test",history.length>0],["Speed Starter","Reach 30 WPM",history.some(x=>x.wpm>=30)],["Fast Fingers","Reach 50 WPM",history.some(x=>x.wpm>=50)],["Accuracy King","Achieve 100% accuracy",history.some(x=>x.accuracy===100)],["Game Champion","Win 10 games",false],["Typing Legend","Reach 100 WPM",false]];
  return <div className="achievements-grid">{achievements.map(([title,desc,done])=><article className={`achievement ${done?"unlocked":""}`} key={String(title)}><span className="achievement-icon">{done?<Award/>:<Lock/>}</span><div><h3>{String(title)}</h3><p>{String(desc)}</p></div><strong>{done?"UNLOCKED":"LOCKED"}</strong></article>)}</div>;
}

function Profile() {
  const [profile,setProfile]=useState<{name:string;email:string;role:string}|null>(null);
  const [progress,setProgress]=useState<Record<string,number>>({});
  const [history,setHistory]=useState<TestResult[]>([]);
  useEffect(()=>{
    if(!localStorage.getItem("tm-access-token")) return;
    Promise.all([loadProfile(),loadProgress()]).then(([profileData,progressData])=>{
      setProfile(profileData.user);
      setProgress(progressData.progress);
      setHistory(progressData.results);
    }).catch(()=>{});
  },[]);
  const best=history.length?Math.max(...history.map(item=>item.wpm)):0;
  const level=Math.floor((Number(progress.xp)||0)/500)+1;
  const initials=profile?profile.name.split(/\s+/).map(part=>part[0]).join("").slice(0,2).toUpperCase(): "?";
  return <div className="profile-layout"><section className="panel profile-card"><div className="large-avatar">{initials}</div>{profile?<><h2>{profile.name}</h2><p>{profile.email}</p></>:<><h2>Guest profile</h2><p>Sign in to save progress.</p></>}<div className="profile-stats"><div><strong>Level {level}</strong><span>{Number(progress.xp)||0} XP</span></div><div><strong>{best} WPM</strong><span>Personal best</span></div><div><strong>{Number(progress.testsCompleted)||0}</strong><span>Tests completed</span></div></div></section><section className="panel"><div className="panel-head"><h3>Progress</h3></div><div className="badge-row"><span title="Practice"><Zap/></span><span title="Lessons"><GraduationCap/></span><span title="Achievements"><Award/></span></div></section></div>;
}

function SettingsPanel() {
  const [dark,setDark]=useState(localStorage.getItem("tm-theme")==="dark");
  const toggleTheme=()=>{
    const next=!dark;
    setDark(next);
    const theme=next?"dark":"light";
    localStorage.setItem("tm-theme",theme);
    document.documentElement.dataset.theme=theme;
    if(localStorage.getItem("tm-access-token")) updateProfile("",theme).catch(()=>{});
  };
  return <section className="panel settings-panel"><h3>Preferences</h3><div className="setting-row"><div><strong>Dark interface</strong><p>Use a dark, low-glare typing environment</p></div><button className={`switch ${dark?"on":""}`} onClick={toggleTheme}><span/></button></div></section>;
}

function Admin() {
  const [stats,setStats]=useState({totalUsers:0,testsCompleted:0,activeToday:0});
  const [error,setError]=useState("");
  useEffect(()=>{
    if(!localStorage.getItem("tm-access-token")) {setError("Sign in with an admin account.");return;}
    loadAdminStats().then(setStats).catch(err=>setError(err instanceof Error?err.message:"Admin access required"));
  },[]);
  return <div className="admin-grid"><section className="panel"><div className="panel-head"><div><span className="panel-kicker">CONTENT</span><h3>Platform management</h3></div></div>{error&&<p className="auth-error">{error}</p>}<div className="admin-actions">{["Users","Typing lessons","Paragraphs","Words","Games","Achievements"].map(x=><button key={x}><Shield/><span>{x}</span><ChevronRight/></button>)}</div></section><section className="admin-stats"><div><Users/><strong>{stats.totalUsers}</strong><span>Total users</span></div><div><Activity/><strong>{stats.activeToday}</strong><span>Active today</span></div><div><Keyboard/><strong>{stats.testsCompleted}</strong><span>Tests completed</span></div></section></div>;
}

function AuthModal({onClose}:{onClose:()=>void}) {
  if(localStorage.getItem("tm-access-token")){
    return <div className="modal-backdrop" onMouseDown={onClose}><section className="auth-modal" onMouseDown={e=>e.stopPropagation()}><button className="modal-close" onClick={onClose}>×</button><span className="brand-mark"><Keyboard/></span><h2>Your account</h2><p>You are signed in and progress is saved to MongoDB.</p><button className="primary" onClick={()=>{logout();window.location.reload();}}>Log out</button></section></div>;
  }
  const [mode,setMode]=useState<"login"|"register">("login");
  const [name,setName]=useState("");
  const [email,setEmail]=useState("");
  const [password,setPassword]=useState("");
  const [error,setError]=useState("");
  const [loading,setLoading]=useState(false);
  const submit=async()=>{
    setError("");
    setLoading(true);
    try {
      if(mode==="register") await register(name,email,password);
      else await login(email,password);
      onClose();
      window.location.reload();
    } catch (err) {
      setError(err instanceof Error?err.message:"Authentication failed");
    } finally {
      setLoading(false);
    }
  };
  return <div className="modal-backdrop" onMouseDown={onClose}><section className="auth-modal" onMouseDown={e=>e.stopPropagation()}><button className="modal-close" onClick={onClose}>×</button><span className="brand-mark"><Keyboard/></span><h2>{mode==="login"?"Welcome back":"Create your account"}</h2><p>{mode==="login"?"Continue improving your typing speed.":"Save progress and compete with others."}</p>{mode==="register"&&<label>Name<input value={name} onChange={e=>setName(e.target.value)} placeholder="Alex Johnson"/></label>}<label>Email<input type="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com"/></label><label>Password<input type="password" value={password} onChange={e=>setPassword(e.target.value)} placeholder="••••••••"/></label>{error&&<p className="auth-error">{error}</p>}<button className="primary" disabled={loading} onClick={submit}>{loading?"Please wait...":mode==="login"?"Log in":"Create account"}</button><button className="text-button" onClick={()=>setMode(mode==="login"?"register":"login")}>{mode==="login"?"New here? Create account":"Already have an account? Log in"}</button></section></div>;
}

export default App;
