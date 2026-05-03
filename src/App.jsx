import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { createPortal } from 'react-dom';
import {
  Dna, Shuffle, Clock, ChevronLeft, ChevronRight,
  CheckCircle2, XCircle, Home, PlayCircle, Search,
  BarChart2, RotateCcw, Zap, Sun, Moon,
  BookOpen, Target, Trash2, Bookmark, AlertTriangle,
  Trophy, ArrowLeftRight, Layers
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
const SAVED_ERR_KEY = 'bx_saved_errors_v2';
const LETTERS = ['А', 'Б', 'В', 'Г', 'Д', 'Е', 'Ж', 'З'];
const SWIPE_THRESHOLD = 85;

const allQuestions = questionsDataRaw;
const topicMap = {};
allQuestions.forEach(q => { topicMap[q.topic] = (topicMap[q.topic] || 0) + 1; });
const topics = Object.keys(topicMap);

/* ══════════════════════════════════════════════════════════
   SWIPE CARD STACK
   — placeholder in normal flow catches pointer events &
     measures position; actual card rendered via Portal so
     it can fly freely beyond any overflow:hidden ancestor.
══════════════════════════════════════════════════════════ */
function SwipeCardStack({ cards, onLeft, onRight, renderCard, onDone }) {
  // Snapshot the cards array on first render.
  // The parent may mutate its copy (e.g. removeError in MY_ERRORS), but
  // we always work with the original list so idx stays in sync with length.
  const [localCards] = useState(() => [...cards]);

  const [idx, setIdx] = useState(0);
  const [dx, setDx] = useState(0);
  const [exiting, setExiting] = useState(null);   // 'left' | 'right' | null
  const [portaling, setPortaling] = useState(false);
  const [cardRect, setCardRect] = useState(null);
  const [interacted, setInteracted] = useState(false);

  const placeholderRef = useRef(null);
  const startX = useRef(null);
  const dragging = useRef(false);

  /* Trigger swipe-away animation then advance */
  const trigger = useCallback((dir, card) => {
    setExiting(dir);
    setTimeout(() => {
      dir === 'left' ? onLeft(card) : onRight(card);
      setIdx(i => i + 1);
      setDx(0);
      setExiting(null);
      setPortaling(false);
      setCardRect(null);
    }, 340);
  }, [onLeft, onRight]);

  const handlePointerDown = (e) => {
    if (exiting || idx >= localCards.length) return;
    const rect = placeholderRef.current?.getBoundingClientRect();
    if (rect) setCardRect(rect);
    setPortaling(true);
    startX.current = e.clientX;
    dragging.current = true;
    setInteracted(true);
    try { placeholderRef.current?.setPointerCapture(e.pointerId); } catch { }
  };

  const handlePointerMove = (e) => {
    if (!dragging.current || startX.current === null) return;
    setDx(e.clientX - startX.current);
  };

  const handlePointerUp = () => {
    if (!dragging.current) return;
    dragging.current = false;
    if (Math.abs(dx) >= SWIPE_THRESHOLD && !exiting && idx < localCards.length) {
      trigger(dx > 0 ? 'right' : 'left', localCards[idx]);
    } else {
      setDx(0);
      setPortaling(false);
    }
    startX.current = null;
  };

  /* Derived values */
  const goingLeft = dx < -6;
  const goingRight = dx > 6;
  const progress = Math.min(Math.abs(dx) / SWIPE_THRESHOLD, 1);
  const glowOpacity = exiting
    ? 1
    : goingLeft ? Math.min(-dx / SWIPE_THRESHOLD, 1)
      : goingRight ? Math.min(dx / SWIPE_THRESHOLD, 1)
        : 0;
  const showLeftGlow = (goingLeft || exiting === 'left') && glowOpacity > 0;
  const showRightGlow = (goingRight || exiting === 'right') && glowOpacity > 0;

  const rotation = dx * 0.04;
  let tx = dx;
  if (exiting === 'left') tx = -(window.innerWidth + 300);
  if (exiting === 'right') tx = window.innerWidth + 300;

  const cardTransition = exiting
    ? 'transform 0.34s cubic-bezier(0.4,0,1,1)'
    : dx === 0 && !dragging.current
      ? 'transform 0.38s cubic-bezier(0.34,1.56,0.64,1)'
      : 'none';

  /* Done state */
  if (idx >= localCards.length) {
    return (
      <div className="swipe-done">
        <div className="swipe-done-icon"><CheckCircle2 size={40} /></div>
        <div className="swipe-done-title">Все карточки просмотрены</div>
        <button className="btn-primary" style={{ marginTop: 28 }} onClick={onDone}>
          <Home size={17} /> На главную
        </button>
      </div>
    );
  }

  // Vertical positioning of edge glows — centred on the card
  const glowPad = 24; // px extra above/below card
  const glowTop = cardRect ? cardRect.top - glowPad : undefined;
  const glowHeight = cardRect ? cardRect.height + glowPad * 2 : undefined;

  return (
    <div className="swipe-stack">
      {/* ── Edge glows: fixed to viewport, vertically aligned to card ── */}
      {createPortal(
        <>
          <div
            className="edge-glow edge-glow-left"
            style={{
              opacity: showLeftGlow ? glowOpacity : 0,
              top: glowTop,
              height: glowHeight,
            }}
          >
            <Trash2 size={26} />
          </div>
          <div
            className="edge-glow edge-glow-right"
            style={{
              opacity: showRightGlow ? glowOpacity : 0,
              top: glowTop,
              height: glowHeight,
            }}
          >
            <Bookmark size={26} />
          </div>
        </>,
        document.body
      )}

      {/* Counter */}
      <div className="swipe-counter">{idx + 1} / {localCards.length}</div>

      {/* Gesture hint */}
      <div className={`swipe-gesture-hint${interacted ? ' hidden' : ''}`}>
        <ArrowLeftRight size={13} />
        <span>свайп влево или вправо</span>
      </div>

      {/* Card stack wrapper */}
      <div className="card-stack-wrapper">
        {/* Peek card */}
        {idx + 1 < localCards.length && (
          <div className="swipe-card swipe-card-peek">
            {renderCard(localCards[idx + 1], false)}
          </div>
        )}

        {/*
          Placeholder — always in normal flow so layout height is maintained.
          It's the pointer-event target (captures pointermove even while portaling).
          Invisible when portaling (portal clone is shown instead).
        */}
        <div
          ref={placeholderRef}
          className="swipe-card"
          style={{
            visibility: portaling ? 'hidden' : 'visible',
            cursor: 'grab',
            userSelect: 'none',
            touchAction: 'none',
          }}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
        >
          {renderCard(localCards[idx], true)}
        </div>
      </div>

      {/* ── Portal clone — free to fly beyond any overflow boundary ── */}
      {/* z-index 9998 = BELOW edge glows (10000) so card slides under them */}
      {portaling && cardRect && createPortal(
        <div
          className="swipe-card swipe-card-flying"
          style={{
            position: 'fixed',
            top: cardRect.top,
            left: cardRect.left,
            width: cardRect.width,
            height: cardRect.height,
            transform: `translateX(${tx}px) rotate(${rotation}deg)`,
            transition: cardTransition,
            pointerEvents: 'none',
            zIndex: 9998,
            willChange: 'transform',
          }}
        >
          {renderCard(localCards[idx], true)}
        </div>,
        document.body
      )}
    </div>
  );
}

/* ─── MISTAKE CARD CONTENT ───────────────────────────────── */
function MistakeCardContent({ item, showUserAnswer = true }) {
  return (
    <div className="mcard-body">
      <div className="mcard-topic">{item.topic}</div>
      <div className="mcard-question">{item.question}</div>
      {showUserAnswer && item.userAnswer && (
        <div className="mcard-answer wrong-answer">
          <div className="mcard-answer-label">
            <XCircle size={13} /> Ваш ответ
          </div>
          <div className="mcard-answer-text">{item.userAnswer}</div>
        </div>
      )}
      <div className="mcard-answer correct-answer">
        <div className="mcard-answer-label">
          <CheckCircle2 size={13} /> Правильный ответ
        </div>
        <div className="mcard-answer-text">{item.correct_answer}</div>
      </div>
    </div>
  );
}

/* ══════════════════════════════════════════════════════════
   APP
══════════════════════════════════════════════════════════ */
export default function App() {
  /* ── Theme ── */
  const [dark, setDark] = useState(() => {
    const s = localStorage.getItem(THEME_KEY);
    return s ? s === 'dark' : window.matchMedia('(prefers-color-scheme: dark)').matches;
  });
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
    localStorage.setItem(THEME_KEY, dark ? 'dark' : 'light');
  }, [dark]);

  /* ── Saved errors ── */
  const [savedErrors, setSavedErrors] = useState(() => {
    try { return JSON.parse(localStorage.getItem(SAVED_ERR_KEY)) || []; }
    catch { return []; }
  });
  useEffect(() => {
    localStorage.setItem(SAVED_ERR_KEY, JSON.stringify(savedErrors));
  }, [savedErrors]);

  const saveError = (item) => setSavedErrors(p =>
    p.some(e => e.question === item.question) ? p : [...p, { ...item }]);
  const removeError = (item) => setSavedErrors(p =>
    p.filter(e => e.question !== item.question));

  /* ── View state ── */
  const [view, setView] = useState('MENU');
  const [showTimeModal, setShowTimeModal] = useState(false);
  const [timePreset, setTimePreset] = useState(10);
  const [customTime, setCustomTime] = useState('10');
  const [gameState, setGameState] = useState(null);
  const [selectedOpt, setSelectedOpt] = useState(null);
  const [topicSearch, setTopicSearch] = useState('');
  const [multiSelectMode, setMultiSelectMode] = useState(false);
  const [selectedTopics, setSelectedTopics] = useState(new Set());
  const timerRef = useRef(null);

  /* ── Restore session ── */
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const gs = JSON.parse(raw);
        if (gs?.questions?.length && gs.currentIndex < gs.questions.length && !gs.isFinished)
          setGameState(gs);
        else localStorage.removeItem(STORAGE_KEY);
      }
    } catch { /* noop */ }
  }, []);

  /* ── Persist session ── */
  useEffect(() => {
    if (gameState && !gameState.isFinished)
      localStorage.setItem(STORAGE_KEY, JSON.stringify(gameState));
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

  /* ── Auto-navigate to STATS when finished ── */
  useEffect(() => {
    if (gameState?.isFinished && view === 'PLAYING') {
      clearInterval(timerRef.current);
      setView('STATS');
      localStorage.removeItem(STORAGE_KEY);
    }
  }, [gameState?.isFinished, view]);

  /* ── Start game ── */
  const startGame = (mode, topic = null, timeSec = null, customQuestions = null) => {
    let qs = customQuestions
      ? [...customQuestions]
      : topic
        ? allQuestions.filter(q => q.topic === topic)
        : [...allQuestions];
    qs = shuffle(qs).map(q => ({ ...q, options: shuffle(q.options || []) }));
    const gs = {
      mode, topic, questions: qs,
      currentIndex: 0, correctCount: 0, incorrectCount: 0,
      timeRemaining: timeSec, isFinished: false, mistakes: [],
    };
    localStorage.removeItem(STORAGE_KEY);
    setGameState(gs);
    setSelectedOpt(null);
    setShowTimeModal(false);
    setView('PLAYING');
  };

  /* ── Answer ── */
  const handleAnswer = (opt) => {
    if (selectedOpt !== null) return;
    const q = gameState.questions[gameState.currentIndex];
    const correct = opt === q.correct_answer;
    if (gameState.mode === 'TIME') {
      advanceQuestion(correct, opt, q);
    } else {
      setSelectedOpt(opt);
      setTimeout(() => advanceQuestion(correct, opt, q), 1100);
    }
  };

  const advanceQuestion = (correct, userAnswer, q) => {
    setGameState(prev => {
      const next = prev.currentIndex + 1;
      const fin = next >= prev.questions.length;
      const newMistakes = correct
        ? prev.mistakes
        : [...prev.mistakes, {
          topic: q.topic, question: q.question,
          options: q.options, correct_answer: q.correct_answer, userAnswer,
        }];
      return {
        ...prev,
        correctCount: correct ? prev.correctCount + 1 : prev.correctCount,
        incorrectCount: !correct ? prev.incorrectCount + 1 : prev.incorrectCount,
        currentIndex: next, isFinished: fin, mistakes: newMistakes,
      };
    });
    setSelectedOpt(null);
  };

  const exitToMenu = () => {
    clearInterval(timerRef.current);
    setSelectedOpt(null);
    setView('MENU');
  };

  const fmt = s => s != null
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
        <div className="brand-icon-wrap"><Dna size={30} /></div>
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
                : gameState.mode === 'COMBINED' ? 'Сборный тест'
                  : gameState.mode === 'ENDLESS' ? 'Бесконечный' : 'На время'}
              &nbsp;·&nbsp;{gameState.currentIndex}&nbsp;/&nbsp;{gameState.questions.length}
            </span>
          </div>
          <button className="continue-btn" onClick={() => setView('PLAYING')}>Продолжить</button>
        </div>
      )}

      <div className="section-label">Режим тренировки</div>
      <div className="mode-list">
        <button className="mode-card" onClick={() => setView('TOPICS')}>
          <div className="mode-icon"><BookOpen size={20} /></div>
          <div className="mode-body">
            <div className="mode-title">По темам</div>
            <div className="mode-desc">Один или несколько разделов. Ответ показывается сразу.</div>
          </div>
          <ChevronRight size={17} className="mode-arrow" />
        </button>

        <button className="mode-card" onClick={() => startGame('ENDLESS')}>
          <div className="mode-icon sky"><Shuffle size={20} /></div>
          <div className="mode-body">
            <div className="mode-title">Бесконечный</div>
            <div className="mode-desc">Все {allQuestions.length} вопросов в случайном порядке.</div>
          </div>
          <ChevronRight size={17} className="mode-arrow" />
        </button>

        <button className="mode-card" onClick={() => setShowTimeModal(true)}>
          <div className="mode-icon amber"><Clock size={20} /></div>
          <div className="mode-body">
            <div className="mode-title">На время</div>
            <div className="mode-desc">Ограниченное время. Ответы — после окончания.</div>
          </div>
          <ChevronRight size={17} className="mode-arrow" />
        </button>
      </div>

      <div className="section-label">Работа над ошибками</div>
      <button className="mode-card" onClick={() => setView('MY_ERRORS')}>
        <div className="mode-icon rose"><AlertTriangle size={20} /></div>
        <div className="mode-body">
          <div className="mode-title">Мои ошибки</div>
          <div className="mode-desc">
            {savedErrors.length === 0
              ? 'Нет сохранённых вопросов'
              : `${savedErrors.length} ${savedErrors.length === 1 ? 'вопрос' : savedErrors.length < 5 ? 'вопроса' : 'вопросов'} для повторения`}
          </div>
        </div>
        <ChevronRight size={17} className="mode-arrow" />
      </button>

      {showTimeModal && (
        <div className="modal-backdrop" onClick={() => setShowTimeModal(false)}>
          <div className="modal-sheet" onClick={e => e.stopPropagation()}>
            <div className="modal-handle" />
            <div className="modal-title">Время на решение</div>
            <div className="modal-sub">Выберите или введите количество минут</div>
            <div className="preset-grid">
              {[5, 10, 15, 20, 30, 45, 60, 90].map(m => (
                <button key={m}
                  className={`preset-btn${timePreset === m ? ' active' : ''}`}
                  onClick={() => { setTimePreset(m); setCustomTime(String(m)); }}
                >{m} мин</button>
              ))}
            </div>
            <div className="custom-row">
              <label>Своё время (мин.)</label>
              <input type="number" className="time-input"
                value={customTime} min={1} max={180}
                onChange={e => { setCustomTime(e.target.value); setTimePreset(null); }} />
            </div>
            <button className="btn-primary"
              onClick={() => startGame('TIME', null, (parseInt(customTime) || 10) * 60)}>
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
    <div className={`screen ${multiSelectMode ? 'pb-bottom' : ''}`}>
      <ThemeBtn />
      <div className="screen-header">
        <button className="icon-btn" onClick={() => {
          if (multiSelectMode) {
            setMultiSelectMode(false);
            setSelectedTopics(new Set());
          } else {
            setView('MENU');
          }
        }}>
          <ChevronLeft size={18} />
        </button>
        <span className="screen-title">{multiSelectMode ? 'Выбор тем' : 'Темы'}</span>
        {!multiSelectMode && (
          <button className="icon-btn" style={{ marginLeft: 'auto' }} onClick={() => setMultiSelectMode(true)} title="Выбрать несколько тем">
            <Layers size={18} />
          </button>
        )}
      </div>
      <div className="search-wrap">
        <Search size={16} />
        <input className="search-input" placeholder="Поиск темы..."
          value={topicSearch} onChange={e => setTopicSearch(e.target.value)} />
      </div>
      <div className="topic-scroll">
        {filteredTopics.map((t, i) => {
          const isSelected = selectedTopics.has(t);
          return (
            <div key={t} className={`topic-item ${multiSelectMode && isSelected ? 'selected' : ''}`} onClick={() => {
              if (multiSelectMode) {
                const next = new Set(selectedTopics);
                if (next.has(t)) next.delete(t);
                else next.add(t);
                setSelectedTopics(next);
              } else {
                startGame('TOPIC', t);
              }
            }}>
              {multiSelectMode && (
                <div className="topic-checkbox" style={{ marginRight: 12 }}>
                  {isSelected ? <CheckCircle2 size={20} color="var(--primary)" /> : <div className="checkbox-empty" />}
                </div>
              )}
              {!multiSelectMode && <div className="topic-num">{i + 1}</div>}
              <div className="topic-name">{t}</div>
              <span className="topic-count">{topicMap[t]} воп.</span>
              {!multiSelectMode && <ChevronRight size={15} className="topic-chevron" />}
            </div>
          );
        })}
        {filteredTopics.length === 0 && <div className="empty">Ничего не найдено</div>}
      </div>

      {multiSelectMode && selectedTopics.size > 0 && (
        <div className="floating-bottom-bar">
          <button className="btn-primary" onClick={() => {
            const combinedQuestions = allQuestions.filter(q => selectedTopics.has(q.topic));
            startGame('COMBINED', 'Сборный тест', null, combinedQuestions);
            setMultiSelectMode(false);
            setSelectedTopics(new Set());
          }}>
            <PlayCircle size={17} />
            Начать ({selectedTopics.size})
          </button>
        </div>
      )}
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
              <button key={i} className={cls} disabled={selectedOpt !== null}
                onClick={() => handleAnswer(opt)}>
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
    const mistakes = gameState?.mistakes || [];
    const headline = pct >= 80 ? 'Отлично' : pct >= 60 ? 'Хорошо' : 'Продолжай учиться';
    const ModeIcon = gameState?.mode === 'TOPIC' ? BookOpen
      : gameState?.mode === 'COMBINED' ? Layers
        : gameState?.mode === 'ENDLESS' ? Shuffle : Clock;
    const modeLabel = gameState?.mode === 'TOPIC' ? 'По теме'
      : gameState?.mode === 'COMBINED' ? 'Сборный тест'
        : gameState?.mode === 'ENDLESS' ? 'Бесконечный' : 'На время';

    return (
      <div className="screen">
        <ThemeBtn />
        <div className="stats-top">
          <div className="ring-wrap">
            <svg viewBox="0 0 148 148">
              <circle className="ring-bg" cx="74" cy="74" r={R} />
              <circle className="ring-fg" cx="74" cy="74" r={R}
                strokeDasharray={`${dash} ${CIRC}`} strokeDashoffset="0" />
            </svg>
            <div className="ring-center">
              <div className="ring-pct">{pct}%</div>
              <div className="ring-sub">результат</div>
            </div>
          </div>
          <div className="stats-headline">{headline}</div>
          <div className="mode-chip"><ModeIcon size={12} /> {modeLabel}</div>
        </div>

        <div className="stats-grid">
          <div className="stat-tile stat-total"><div className="stat-val">{total}</div><div className="stat-lbl">Ответов</div></div>
          <div className="stat-tile stat-pct"><div className="stat-val">{pct}%</div><div className="stat-lbl">Точность</div></div>
          <div className="stat-tile stat-correct"><div className="stat-val">{gameState?.correctCount}</div><div className="stat-lbl">Правильных</div></div>
          <div className="stat-tile stat-wrong"><div className="stat-val">{gameState?.incorrectCount}</div><div className="stat-lbl">Ошибок</div></div>
        </div>

        {mistakes.length > 0 && (
          <button className="btn-errors" onClick={() => setView('REVIEW_ERRORS')}>
            <AlertTriangle size={17} />
            Разобрать ошибки ({mistakes.length})
            <ChevronRight size={16} style={{ marginLeft: 'auto' }} />
          </button>
        )}

        <button className="btn-primary" onClick={() => { setGameState(null); setView('MENU'); }}>
          <Home size={17} /> На главную
        </button>
        <button className="btn-secondary" onClick={() =>
          startGame(gameState.mode, gameState.topic,
            gameState.mode === 'TIME' ? (timePreset || 10) * 60 : null)}>
          <RotateCcw size={16} /> Повторить
        </button>
      </div>
    );
  }

  /* ══════════════════════════════════════════════════════
     REVIEW ERRORS
  ══════════════════════════════════════════════════════ */
  if (view === 'REVIEW_ERRORS') {
    const mistakes = gameState?.mistakes || [];
    return (
      <div className="screen">
        <ThemeBtn />
        <div className="screen-header">
          <button className="icon-btn" onClick={() => setView('STATS')}><ChevronLeft size={18} /></button>
          <span className="screen-title">Ошибки попытки</span>
        </div>
        <SwipeCardStack
          cards={mistakes}
          onLeft={() => {/* discard */ }}
          onRight={item => saveError(item)}
          renderCard={item => <MistakeCardContent item={item} showUserAnswer />}
          onDone={() => { setGameState(null); setView('MENU'); }}
        />
      </div>
    );
  }

  /* ══════════════════════════════════════════════════════
     MY ERRORS
  ══════════════════════════════════════════════════════ */
  if (view === 'MY_ERRORS') return (
    <div className="screen">
      <ThemeBtn />
      <div className="screen-header">
        <button className="icon-btn" onClick={() => setView('MENU')}><ChevronLeft size={18} /></button>
        <span className="screen-title">Мои ошибки</span>
      </div>

      {savedErrors.length === 0 ? (
        <div className="errors-empty">
          <div className="errors-empty-icon"><Trophy size={48} /></div>
          <div className="errors-empty-quote">
            Здесь пусто.<br />Либо вы гений — либо ещё не нажали «Начать».
          </div>
          <div className="errors-empty-sub">Скорее всего, второе. Но мы в вас верим.</div>
        </div>
      ) : (
        <>
          <SwipeCardStack
            cards={savedErrors}
            onLeft={item => removeError(item)}
            onRight={() => {/* keep */ }}
            renderCard={item => <MistakeCardContent item={item} showUserAnswer={false} />}
            onDone={() => setView('MENU')}
          />
          {savedErrors.length > 0 && (
            <button className="btn-practice"
              onClick={() => startGame('ERRORS', null, null, savedErrors)}>
              <Target size={17} />
              Тренировать ошибки ({savedErrors.length})
            </button>
          )}
        </>
      )}
    </div>
  );

  return null;
}
