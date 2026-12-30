document.addEventListener('DOMContentLoaded', () => {
  const STORAGE_KEY = 'kineticMoodJar_v1';

  const MOODS = {
    happy: { label: 'Happy', color: '#eab84d' },
    calm: { label: 'Calm', color: '#6f9ec4' },
    excited: { label: 'Excited', color: '#d96b52' },
    tired: { label: 'Tired', color: '#7a8596' },
    wired: { label: 'Wired', color: '#26568c' },
  };

  let notes = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
  let selectedMood = 'happy';
  let activeNoteId = null;
  let soundOn = true;

  const now = new Date();
  let viewYear = now.getFullYear();
  let viewMonth = now.getMonth();

  // DOM
  const canvas = document.getElementById('jarCanvas');
  const ctx = canvas.getContext('2d');
  const noteDate = document.getElementById('noteDate');
  const noteText = document.getElementById('noteText');
  const moodForm = document.getElementById('moodForm');
  const moodPicker = document.getElementById('moodPicker');
  const jarCount = document.getElementById('jarCount');
  const monthLabel = document.getElementById('monthLabel');
  const timelineStrip = document.getElementById('timelineStrip');
  const timelineLegend = document.getElementById('timelineLegend');
  const dominantMood = document.getElementById('dominantMood');
  const soundToggle = document.getElementById('soundToggle');
  const shakeBtn = document.getElementById('shakeBtn');

  const modal = document.getElementById('noteModal');
  const modalDate = document.getElementById('modalDate');
  const modalMood = document.getElementById('modalMood');
  const modalText = document.getElementById('modalText');
  const modalClose = document.getElementById('modalClose');
  const deleteBtn = document.getElementById('deleteBtn');

  const toISO = (y, m, d) =>
    `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  noteDate.value = toISO(now.getFullYear(), now.getMonth(), now.getDate());

  const save = () => localStorage.setItem(STORAGE_KEY, JSON.stringify(notes));

  // Web Audio API: subtle synthesized glass clink
  let audioCtx = null;
  const playClink = (pitch = 1, gainPeak = 0.045) => {
    if (!soundOn) return;
    try {
      if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      const t = audioCtx.currentTime;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(680 * pitch + Math.random() * 220, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.exponentialRampToValueAtTime(gainPeak, t + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(t);
      osc.stop(t + 0.18);
    } catch (_) {}
  };

  // Jar geometry in canvas coords (440x500)
  const JAR = {
    cx: 220,
    left: 72,
    right: 368,
    top: 108,
    bottom: 458,
    neckLeft: 148,
    neckRight: 292,
    neckTop: 62,
  };

  // Physics bodies for current month's notes
  let bodies = [];
  let pointer = { x: 0, y: 0, active: false, down: false };
  let lastClinkTime = 0;

  const syncBodies = (dropNewId = null) => {
    const prefix = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-`;
    const monthNotes = notes.filter((n) => n.date.startsWith(prefix));

    const existing = new Map(bodies.map((b) => [b.note.id, b]));
    bodies = monthNotes.map((note, idx) => {
      if (existing.has(note.id)) {
        const old = existing.get(note.id);
        old.note = note;
        return old;
      }
      const isFresh = note.id === dropNewId;
      return {
        note,
        x: isFresh ? JAR.cx + (Math.random() * 60 - 30) : JAR.left + 48 + ((idx * 53) % (JAR.right - JAR.left - 96)),
        y: isFresh ? 24 : JAR.bottom - 38 - Math.floor(idx / 5) * 34,
        vx: (Math.random() - 0.5) * 2.2,
        vy: isFresh ? 2 : 0,
        r: 22 + (note.text.length % 7),
        angle: (Math.random() - 0.5) * 1.4,
        vAngle: (Math.random() - 0.5) * 0.04,
      };
    });

    jarCount.textContent = `${String(monthNotes.length).padStart(2, '0')} ITEMS`;
    renderTimeline(monthNotes);
  };

  const renderTimeline = (monthNotes) => {
    monthLabel.textContent = new Date(viewYear, viewMonth, 1)
      .toLocaleDateString('en-US', { month: 'short', year: 'numeric' })
      .toUpperCase();

    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    timelineStrip.innerHTML = '';
    timelineStrip.style.gridTemplateColumns = `repeat(${daysInMonth}, 1fr)`;

    const counts = {};
    for (let d = 1; d <= daysInMonth; d++) {
      const iso = toISO(viewYear, viewMonth, d);
      const found = monthNotes.find((n) => n.date === iso);
      const bar = document.createElement('button');
      bar.type = 'button';
      bar.className = 't-bar';
      if (found) {
        counts[found.mood] = (counts[found.mood] || 0) + 1;
        bar.classList.add('filled');
        bar.style.background = MOODS[found.mood].color;
        bar.style.height = `${58 + (found.text.length % 42)}%`;
        bar.title = `${iso} — ${MOODS[found.mood].label}`;
        bar.addEventListener('click', () => openModal(found));
      } else {
        bar.addEventListener('click', () => {
          noteDate.value = iso;
          noteText.focus();
        });
      }
      timelineStrip.appendChild(bar);
    }

    timelineLegend.innerHTML = '';
    let topMood = null;
    Object.keys(MOODS).forEach((k) => {
      if (!counts[k]) return;
      if (!topMood || counts[k] > counts[topMood]) topMood = k;
      const item = document.createElement('span');
      item.className = 'legend-item';
      item.innerHTML = `<i class="dot" style="background:${MOODS[k].color}"></i>${MOODS[k].label} (${counts[k]})`;
      timelineLegend.appendChild(item);
    });
    dominantMood.textContent = topMood ? `TOP: ${MOODS[topMood].label.toUpperCase()}` : '—';
  };

  // Physics Step
  const stepPhysics = () => {
    const gravity = 0.42;
    const damping = 0.56;
    const floor = JAR.bottom - 10;

    for (let i = 0; i < bodies.length; i++) {
      const b = bodies[i];
      b.vy += gravity;
      b.vx *= 0.992;
      b.vy *= 0.995;

      // Pointer repulsion / nudge when moving inside jar
      if (pointer.active && !pointer.down) {
        const dx = b.x - pointer.x;
        const dy = b.y - pointer.y;
        const dist = Math.hypot(dx, dy);
        if (dist < b.r + 28 && dist > 0.1) {
          const force = (b.r + 28 - dist) * 0.04;
          b.vx += (dx / dist) * force;
          b.vy += (dy / dist) * force;
        }
      }

      b.x += b.vx;
      b.y += b.vy;
      b.angle += b.vAngle;
      b.vAngle *= 0.985;

      // Wall constraints
      const minX = JAR.left + b.r + 4;
      const maxX = JAR.right - b.r - 4;
      if (b.x < minX) { b.x = minX; b.vx = Math.abs(b.vx) * damping; }
      if (b.x > maxX) { b.x = maxX; b.vx = -Math.abs(b.vx) * damping; }

      if (b.y + b.r > floor) {
        if (Math.abs(b.vy) > 3.2 && Date.now() - lastClinkTime > 90) {
          playClink(0.85, Math.min(0.05, Math.abs(b.vy) * 0.004));
          lastClinkTime = Date.now();
        }
        b.y = floor - b.r;
        b.vy = -Math.abs(b.vy) * damping * 0.55;
        b.vx *= 0.88;
        b.vAngle *= 0.8;
      }
    }

    // Circle-circle collisions
    for (let i = 0; i < bodies.length; i++) {
      for (let j = i + 1; j < bodies.length; j++) {
        const a = bodies[i];
        const b = bodies[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy);
        const minDist = a.r + b.r;
        if (dist < minDist && dist > 0.001) {
          const nx = dx / dist;
          const ny = dy / dist;
          const overlap = (minDist - dist) * 0.5;
          a.x -= nx * overlap;
          a.y -= ny * overlap;
          b.x += nx * overlap;
          b.y += ny * overlap;

          const rvx = b.vx - a.vx;
          const rvy = b.vy - a.vy;
          const velAlongNormal = rvx * nx + rvy * ny;
          if (velAlongNormal < 0) {
            const impulse = -(1 + 0.35) * velAlongNormal * 0.5;
            a.vx -= impulse * nx;
            a.vy -= impulse * ny;
            b.vx += impulse * nx;
            b.vy += impulse * ny;
            a.vAngle += (Math.random() - 0.5) * 0.015;
            b.vAngle += (Math.random() - 0.5) * 0.015;
          }
        }
      }
    }
  };

  // Draw Jar & Origami/Token Notes
  const drawJar = () => {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Lid
    ctx.fillStyle = '#162d4c';
    ctx.fillRect(JAR.neckLeft - 8, 38, JAR.neckRight - JAR.neckLeft + 16, 22);
    ctx.fillStyle = '#eef2f6';
    for (let x = JAR.neckLeft; x < JAR.neckRight; x += 14) {
      ctx.fillRect(x, 42, 2, 14);
    }

    // Jar glass body path
    const traceJar = () => {
      ctx.beginPath();
      ctx.moveTo(JAR.neckLeft, JAR.neckTop);
      ctx.lineTo(JAR.neckLeft, JAR.top - 12);
      ctx.quadraticCurveTo(JAR.left, JAR.top, JAR.left, JAR.top + 38);
      ctx.lineTo(JAR.left, JAR.bottom - 36);
      ctx.quadraticCurveTo(JAR.left, JAR.bottom, JAR.left + 44, JAR.bottom);
      ctx.lineTo(JAR.right - 44, JAR.bottom);
      ctx.quadraticCurveTo(JAR.right, JAR.bottom, JAR.right, JAR.bottom - 36);
      ctx.lineTo(JAR.right, JAR.top + 38);
      ctx.quadraticCurveTo(JAR.right, JAR.top, JAR.neckRight, JAR.top - 12);
      ctx.lineTo(JAR.neckRight, JAR.neckTop);
      ctx.closePath();
    };

    // Subtle fill behind tokens
    traceJar();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.56)';
    ctx.fill();

    // Draw mood tokens inside
    bodies.forEach((b) => {
      const m = MOODS[b.note.mood];
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(b.angle);

      const s = b.r * 0.92;
      ctx.fillStyle = m.color;
      ctx.strokeStyle = '#162d4c';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-s, -s * 0.78, s * 2, s * 1.56, 8);
      ctx.fill();
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(-s + 5, -s * 0.25);
      ctx.lineTo(s - 5, -s * 0.25);
      ctx.strokeStyle = 'rgba(22, 45, 76, 0.24)';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      const day = b.note.date.split('-')[2];
      ctx.fillStyle = (b.note.mood === 'wired' || b.note.mood === 'tired') ? '#f6f8fb' : '#162d4c';
      ctx.font = '600 11px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(day, 0, 5);

      ctx.restore();
    });

    // Jar outline & reflection stroke
    traceJar();
    ctx.strokeStyle = '#162d4c';
    ctx.lineWidth = 2.6;
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(JAR.left + 16, JAR.top + 48);
    ctx.lineTo(JAR.left + 16, JAR.bottom - 52);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.stroke();

    // Empty prompt
    if (!bodies.length) {
      ctx.fillStyle = '#526884';
      ctx.font = 'italic 20px "Instrument Serif", serif';
      ctx.textAlign = 'center';
      ctx.fillText('drop a note to start', JAR.cx, 290);
    }
  };

  const loop = () => {
    stepPhysics();
    drawJar();
    requestAnimationFrame(loop);
  };

  // Canvas pointer mapping
  const getCoords = (e) => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  canvas.addEventListener('pointermove', (e) => {
    const c = getCoords(e);
    pointer.x = c.x;
    pointer.y = c.y;
    pointer.active = true;
  });

  canvas.addEventListener('pointerleave', () => {
    pointer.active = false;
  });

  canvas.addEventListener('pointerdown', (e) => {
    const c = getCoords(e);
    for (let i = bodies.length - 1; i >= 0; i--) {
      const b = bodies[i];
      if (Math.hypot(c.x - b.x, c.y - b.y) <= b.r + 4) {
        openModal(b.note);
        return;
      }
    }
  });

  // Modal
  const openModal = (note) => {
    activeNoteId = note.id;
    modalDate.textContent = note.date;
    modalMood.textContent = MOODS[note.mood].label;
    modalMood.style.background = MOODS[note.mood].color;
    modalMood.style.color = (note.mood === 'wired' || note.mood === 'tired') ? '#f6f8fb' : '#162d4c';
    modalText.textContent = `"${note.text}"`;
    modal.classList.add('open');
  };

  const closeModal = () => {
    modal.classList.remove('open');
    activeNoteId = null;
  };

  modalClose.addEventListener('click', closeModal);
  modal.addEventListener('click', (e) => {
    if (e.target === modal) closeModal();
  });

  deleteBtn.addEventListener('click', () => {
    if (!activeNoteId) return;
    notes = notes.filter((n) => n.id !== activeNoteId);
    save();
    closeModal();
    syncBodies();
  });

  // Mood picker
  moodPicker.querySelectorAll('.mood-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      moodPicker.querySelectorAll('.mood-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      selectedMood = btn.dataset.mood;
    });
  });

  // Submit new note
  moodForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const dateVal = noteDate.value;
    const textVal = noteText.value.trim();
    if (!dateVal || !textVal) return;

    const id = Date.now().toString();
    const existingIdx = notes.findIndex((n) => n.date === dateVal);
    const entry = { id, date: dateVal, mood: selectedMood, text: textVal };
    if (existingIdx >= 0) notes[existingIdx] = entry;
    else notes.push(entry);

    save();
    noteText.value = '';
    const [y, m] = dateVal.split('-').map(Number);
    viewYear = y;
    viewMonth = m - 1;
    playClink(1.2, 0.06);
    syncBodies(id);
  });

  // Shake Jar
  shakeBtn.addEventListener('click', () => {
    bodies.forEach((b) => {
      b.vy -= 10 + Math.random() * 8;
      b.vx += (Math.random() - 0.5) * 18;
      b.vAngle += (Math.random() - 0.5) * 0.35;
    });
    playClink(1.05, 0.07);
    setTimeout(() => playClink(1.3, 0.045), 90);
  });

  soundToggle.addEventListener('click', () => {
    soundOn = !soundOn;
    soundToggle.textContent = soundOn ? 'SFX: ON' : 'SFX: OFF';
    soundToggle.setAttribute('aria-pressed', String(soundOn));
  });

  document.getElementById('prevMonth').addEventListener('click', () => {
    viewMonth--;
    if (viewMonth < 0) { viewMonth = 11; viewYear--; }
    syncBodies();
  });

  document.getElementById('nextMonth').addEventListener('click', () => {
    viewMonth++;
    if (viewMonth > 11) { viewMonth = 0; viewYear++; }
    syncBodies();
  });

  syncBodies();
  loop();
});