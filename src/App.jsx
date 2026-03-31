import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Dna, Shuffle, Clock, ChevronLeft, ChevronRight,
  CheckCircle2, XCircle, Home, PlayCircle, Search,
  BarChart2, RotateCcw, Zap, Sun, Moon, Award,
  BookOpen, Target
} from 'lucide-react';
import questionsDataRaw from './data/questions.json';
import './index.css';

/* ─── UTILS ─────────────────────────────────────────────── */
function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const STORAGE_KEY = 'bx_quiz_v3';
const THEME_KEY = 'bx_theme_v1';
const LETTERS = ['А', 'Б', 'В', 'Г', 'Д', 'Е', 'Ж', 'З'];

const allQuestions = questionsDataRaw;

const topicMap = {};
allQuestions.forEach(q => {
  topicMap[q.topic] = (topicMap[q.topic] || 0) + 1;
});
const topics = Object.keys(topicMap);

/* ══════════════════════════════════════════════════════════
   APP
══════════════════════════════════════════════════════════ */
export default function App() {
  // THEME
  const [dark, setDark] = useState(() => {
    const stored = localStorage.getItem(THEME_KEY);
    return stored ? stored === 'dark' : window.matchMedia('(prefers-color-scheme: dark)').matches;
  });

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
    localStorage.setItem(THEME_KEY, dark ? 'dark' : 'light');
  }, [dark]);

  // VIEW
  const [view, setView] = useState('MENU');
  const [showTimeModal, setShowTimeModal] = useState(false);
  const [timePreset, setTimePreset] = useState(10);
  const [customTime, setCustomTime] = useState('10');
  const [gameState, setGameState] = useState(null);
  const [selectedOpt, setSelectedOpt] = useState(null);
  const [topicSearch, setTopicSearch] = useState('');
  const timerRef = useRef(null);

  /* ── Restore ── */
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const gs = JSON.parse(raw);
        if (gs?.questions?.length && gs.currentIndex < gs.questions.length && !gs.isFinished) {
          setGameState(gs);
        } else {
          localStorage.removeItem(STORAGE_KEY);
        }
      }
    } catch { /* noop */ }
  }, []);

  /* ── Persist ── */
  useEffect(() => {
    if (gameState && !gameState.isFinished) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(gameState));
    }
  }, [gameState]);

  /* ── Timer ── */
  useEffect(() => {
    clearInterval(timerRef.current);
    if (view === 'PLAYING' && gameState?.mode === 'TIME' && !gameState.isFinished) {
      timerRef.current = setInterval(() => {
        setGameState(prev => {
          if (!prev) return prev;
          if (prev.timeRemaining <= 1) {
            clearInterval(timerRef.current);
            return { ...prev, timeRemaining: 0, isFinished: true };
          }
          return { ...prev, timeRemaining: prev.timeRemaining - 1 };
        });
      }, 1000);
    }
    return () => clearInterval(timerRef.current);
  }, [view, gameState?.mode, gameState?.isFinished]);

  /* ── Finish ── */
  useEffect(() => {
    if (gameState?.isFinished && view === 'PLAYING') {
      clearInterval(timerRef.current);
      setView('STATS');
      localStorage.removeItem(STORAGE_KEY);
    }
  }, [gameState?.isFinished, view]);

  const startGame = (mode, topic = null, timeSec = null) => {
    let qs = topic
      ? allQuestions.filter(q => q.topic === topic)
      : [...allQuestions];
    qs = shuffle(qs).map(q => ({ ...q, options: shuffle(q.options) }));

    const gs = {
      mode, topic, questions: qs,
      currentIndex: 0, correctCount: 0, incorrectCount: 0,
      timeRemaining: timeSec, isFinished: false,
    };
    localStorage.removeItem(STORAGE_KEY);
    setGameState(gs);
    setSelectedOpt(null);
    setShowTimeModal(false);
    setView('PLAYING');
  };

  const handleAnswer = (opt) => {
    if (selectedOpt !== null) return;
    const q = gameState.questions[gameState.currentIndex];
    const correct = opt === q.correct_answer;
    if (gameState.mode === 'TIME') {
      advanceQuestion(correct);
    } else {
      setSelectedOpt(opt);
      setTimeout(() => advanceQuestion(correct), 1100);
    }
  };

  const advanceQuestion = (correct) => {
    setGameState(prev => {
      const next = prev.currentIndex + 1;
      const fin = next >= prev.questions.length;
      return {
        ...prev,
        correctCount: correct ? prev.correctCount + 1 : prev.correctCount,
        incorrectCount: !correct ? prev.incorrectCount + 1 : prev.incorrectCount,
        currentIndex: next,
        isFinished: fin,
      };
    });
    setSelectedOpt(null);
  };

  const exitToMenu = () => {
    clearInterval(timerRef.current);
    setSelectedOpt(null);
    setView('MENU');
  };

  const fmt = (s) => s != null
    ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
    : '0:00';

  const filteredTopics = useMemo(
    () => topics.filter(t => t.toLowerCase().includes(topicSearch.toLowerCase())),
    [topicSearch]
  );

  const ThemeBtn = () => (
    <button className="theme-toggle" onClick={() => setDark(d => !d)} title="Сменить тему">
      {dark ? <Sun size={17} /> : <Moon size={17} />}
    </button>
  );

  /* ══════════════════════════════════════════════════════
     MENU
  ══════════════════════════════════════════════════════ */
  if (view === 'MENU') return (
    <div className="screen">
      <ThemeBtn />

      <div className="brand">
        <div className="brand-icon-wrap">
          <Dna size={30} />
        </div>
        <div className="brand-title">Биохимия</div>
        <div className="brand-sub">{allQuestions.length} вопросов · {topics.length} тем</div>
      </div>

      {gameState && !gameState.isFinished && (
        <div className="continue-banner">
          <div className="continue-icon"><PlayCircle size={20} /></div>
          <div className="continue-body">
            <strong>Незавершённая сессия</strong>
            <span>
              {gameState.mode === 'TOPIC' ? 'По теме'
                : gameState.mode === 'ENDLESS' ? 'Бесконечный' : 'На время'}
              &nbsp;·&nbsp;{gameState.currentIndex} / {gameState.questions.length}
            </span>
          </div>
          <button className="continue-btn" onClick={() => setView('PLAYING')}>
            Продолжить
          </button>
        </div>
      )}

      <div className="section-label">Режим тренировки</div>

      <div className="mode-list">
        <button className="mode-card" onClick={() => setView('TOPICS')}>
          <div className="mode-icon">
            <BookOpen size={20} />
          </div>
          <div className="mode-body">
            <div className="mode-title">По темам</div>
            <div className="mode-desc">Выберите конкретную тему. Ответ показывается сразу.</div>
          </div>
          <ChevronRight size={17} className="mode-arrow" />
        </button>

        <button className="mode-card" onClick={() => startGame('ENDLESS')}>
          <div className="mode-icon sky">
            <Shuffle size={20} />
          </div>
          <div className="mode-body">
            <div className="mode-title">Бесконечный</div>
            <div className="mode-desc">Все {allQuestions.length} вопросов в случайном порядке.</div>
          </div>
          <ChevronRight size={17} className="mode-arrow" />
        </button>

        <button className="mode-card" onClick={() => setShowTimeModal(true)}>
          <div className="mode-icon amber">
            <Clock size={20} />
          </div>
          <div className="mode-body">
            <div className="mode-title">На время</div>
            <div className="mode-desc">Ограниченное время. Ответы — после окончания.</div>
          </div>
          <ChevronRight size={17} className="mode-arrow" />
        </button>
      </div>

      {/* Time modal */}
      {showTimeModal && (
        <div className="modal-backdrop" onClick={() => setShowTimeModal(false)}>
          <div className="modal-sheet" onClick={e => e.stopPropagation()}>
            <div className="modal-handle" />
            <div className="modal-title">Время на решение</div>
            <div className="modal-sub">Выберите или введите количество минут</div>

            <div className="preset-grid">
              {[5, 10, 15, 20, 30, 45, 60, 90].map(m => (
                <button
                  key={m}
                  className={`preset-btn${timePreset === m ? ' active' : ''}`}
                  onClick={() => { setTimePreset(m); setCustomTime(String(m)); }}
                >
                  {m} мин
                </button>
              ))}
            </div>

            <div className="custom-row">
              <label>Своё время (мин.)</label>
              <input
                type="number"
                className="time-input"
                value={customTime}
                min={1} max={180}
                onChange={e => { setCustomTime(e.target.value); setTimePreset(null); }}
              />
            </div>

            <button className="btn-primary" onClick={() => startGame('TIME', null, (parseInt(customTime) || 10) * 60)}>
              <Zap size={17} /> Начать
            </button>
          </div>
        </div>
      )}
    </div>
  );

  /* ══════════════════════════════════════════════════════
     TOPICS
  ══════════════════════════════════════════════════════ */
  if (view === 'TOPICS') return (
    <div className="screen">
      <ThemeBtn />
      <div className="screen-header">
        <button className="icon-btn" onClick={() => setView('MENU')}>
          <ChevronLeft size={18} />
        </button>
        <span className="screen-title">Темы</span>
      </div>

      <div className="search-wrap">
        <Search size={16} />
        <input
          className="search-input"
          placeholder="Поиск темы..."
          value={topicSearch}
          onChange={e => setTopicSearch(e.target.value)}
        />
      </div>

      <div className="topic-scroll">
        {filteredTopics.map((t, i) => (
          <div key={t} className="topic-item" onClick={() => startGame('TOPIC', t)}>
            <div className="topic-num">{i + 1}</div>
            <div className="topic-name">{t}</div>
            <span className="topic-count">{topicMap[t]} воп.</span>
            <ChevronRight size={15} className="topic-chevron" />
          </div>
        ))}
        {filteredTopics.length === 0 && (
          <div className="empty">Ничего не найдено</div>
        )}
      </div>
    </div>
  );

  /* ══════════════════════════════════════════════════════
     PLAYING
  ══════════════════════════════════════════════════════ */
  if (view === 'PLAYING') {
    if (!gameState?.questions?.length) return null;
    const q = gameState.questions[gameState.currentIndex];
    if (!q) return null;
    const isTime = gameState.mode === 'TIME';
    const danger = isTime && gameState.timeRemaining < 60;
    const progress = gameState.currentIndex / gameState.questions.length;

    return (
      <div className="screen">
        <ThemeBtn />

        <div className="quiz-topbar">
          <button className="icon-btn" onClick={exitToMenu}><Home size={17} /></button>

          {isTime ? (
            <div className={`quiz-pill timer${danger ? ' danger' : ''}`}>
              <Clock size={14} />{fmt(gameState.timeRemaining)}
            </div>
          ) : (
            <div className="quiz-pill">
              <BarChart2 size={14} />
              {gameState.currentIndex + 1} / {gameState.questions.length}
            </div>
          )}

          {/* Spacer */}
          <div style={{ width: 38 }} />
        </div>

        <div className="progress-track">
          <div className="progress-fill" style={{ width: `${progress * 100}%` }} />
        </div>

        <div className="question-card">
          <div className="q-meta">
            <span className="q-badge">№ {gameState.currentIndex + 1}</span>
            {!isTime && <span className="q-topic">{q.topic}</span>}
          </div>
          <div className="question-text">{q.question}</div>
        </div>

        <div className="options-list">
          {q.options.map((opt, i) => {
            const show = selectedOpt !== null && !isTime;
            let cls = 'option-btn';
            if (show && opt === q.correct_answer) cls += ' correct';
            else if (show && opt === selectedOpt) cls += ' wrong';
            return (
              <button
                key={i}
                className={cls}
                disabled={selectedOpt !== null}
                onClick={() => handleAnswer(opt)}
              >
                <div className="option-inner">
                  <div className="option-letter">{LETTERS[i]}</div>
                  <div className="option-text">{opt}</div>
                  <div className="option-icon">
                    {show && opt === q.correct_answer && <CheckCircle2 size={18} />}
                    {show && opt === selectedOpt && opt !== q.correct_answer && <XCircle size={18} />}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  /* ══════════════════════════════════════════════════════
     STATS
  ══════════════════════════════════════════════════════ */
  if (view === 'STATS') {
    const total = (gameState?.correctCount || 0) + (gameState?.incorrectCount || 0);
    const pct = total > 0 ? Math.round((gameState.correctCount / total) * 100) : 0;
    const R = 62;
    const CIRC = 2 * Math.PI * R;
    const dash = CIRC * (pct / 100);

    const modeLabel = gameState?.mode === 'TOPIC' ? 'По теме'
      : gameState?.mode === 'ENDLESS' ? 'Бесконечный' : 'На время';
    const ModeIcon = gameState?.mode === 'TOPIC' ? BookOpen
      : gameState?.mode === 'ENDLESS' ? Shuffle : Clock;

    const headline = pct >= 80 ? 'Отлично' : pct >= 60 ? 'Хорошо' : 'Продолжай учиться';

    return (
      <div className="screen">
        <ThemeBtn />

        <div className="stats-top">
          <div className="ring-wrap">
            <svg viewBox="0 0 148 148">
              <circle className="ring-bg" cx="74" cy="74" r={R} />
              <circle
                className="ring-fg"
                cx="74" cy="74" r={R}
                strokeDasharray={`${dash} ${CIRC}`}
                strokeDashoffset="0"
              />
            </svg>
            <div className="ring-center">
              <div className="ring-pct">{pct}%</div>
              <div className="ring-sub">результат</div>
            </div>
          </div>

          <div className="stats-headline">{headline}</div>

          <div className="mode-chip">
            <ModeIcon size={12} /> {modeLabel}
          </div>
        </div>

        <div className="stats-grid">
          <div className="stat-tile stat-total">
            <div className="stat-val">{total}</div>
            <div className="stat-lbl">Ответов</div>
          </div>
          <div className="stat-tile stat-pct">
            <div className="stat-val">{pct}%</div>
            <div className="stat-lbl">Точность</div>
          </div>
          <div className="stat-tile stat-correct">
            <div className="stat-val">{gameState?.correctCount}</div>
            <div className="stat-lbl">Правильных</div>
          </div>
          <div className="stat-tile stat-wrong">
            <div className="stat-val">{gameState?.incorrectCount}</div>
            <div className="stat-lbl">Ошибок</div>
          </div>
        </div>

        <button className="btn-primary" onClick={() => {
          setGameState(null);
          setView('MENU');
        }}>
          <Home size={17} /> На главную
        </button>

        <button className="btn-secondary" onClick={() => {
          startGame(
            gameState.mode,
            gameState.topic,
            gameState.mode === 'TIME' ? (timePreset || 10) * 60 : null
          );
        }}>
          <RotateCcw size={16} /> Повторить
        </button>
      </div>
    );
  }

  return null;
}
