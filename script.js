const canvas = document.getElementById('cosmos');
const ctx = canvas.getContext('2d');
const introLayer = document.getElementById('intro-layer');
const interfaceLayer = document.getElementById('interface-layer');
const terminalOutput = document.getElementById('terminal-output');
const cmdInput = document.getElementById('cmd-input');
const fpsCounter = document.getElementById('fps-counter');

// State
let width, height;
let stars = [];
let particles = []; // For the "Void" mode
let warpSpeed = 0;
let scrollProgress = 0; // 0 to 1 (1 = interface active)
let interfaceActive = false;
let lastTime = 0;

// Config
const STAR_COUNT = 300; // Bilanciato
const BASE_SPEED = 0.2;
const WARP_FACTOR = 40;

// Resize
function resize() {
  width = window.innerWidth;
  height = window.innerHeight;
  canvas.width = width;
  canvas.height = height;
  initStars();
  initParticles();
  generateNoise();
}
window.addEventListener('resize', resize);

// Generate Static Noise (Performance Optimization)
function generateNoise() {
  const noiseCanvas = document.createElement('canvas');
  noiseCanvas.width = 200;
  noiseCanvas.height = 200;
  const nCtx = noiseCanvas.getContext('2d');
  
  const w = noiseCanvas.width;
  const h = noiseCanvas.height;
  const idata = nCtx.createImageData(w, h);
  const buffer32 = new Uint32Array(idata.data.buffer);
  const len = buffer32.length;

  for (let i = 0; i < len; i++) {
    if (Math.random() < 0.5) {
      buffer32[i] = 0xffffffff; // White
    }
  }
  
  nCtx.putImageData(idata, 0, 0);
  
  const url = noiseCanvas.toDataURL();
  document.querySelector('.noise-overlay').style.backgroundImage = `url(${url})`;
}

// Star Class (Intro Mode)
class Star {
  constructor() {
    this.init();
  }
  init() {
    this.x = (Math.random() - 0.5) * width;
    this.y = (Math.random() - 0.5) * height;
    this.z = Math.random() * width;
    this.pz = this.z;
  }
  update(speed) {
    this.z -= speed;
    if (this.z < 1) {
      this.init();
      this.z = width;
      this.pz = this.z;
    }
  }
  draw() {
    const sx = (this.x / this.z) * width + width / 2;
    const sy = (this.y / this.z) * height + height / 2;
    
    // Ottimizzazione: Se è fuori schermo, salta il disegno
    if (sx < -100 || sx > width + 100 || sy < -100 || sy > height + 100) return;

    const px = (this.x / this.pz) * width + width / 2;
    const py = (this.y / this.pz) * height + height / 2;
    
    this.pz = this.z;

    const radius = (1 - this.z / width) * 2.0;
    const alpha = (1 - this.z / width);

    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(sx, sy);
    ctx.strokeStyle = `rgba(255, 255, 255, ${alpha})`;
    ctx.lineWidth = radius;
    ctx.stroke();
  }
}

// Particle Class (Polymorphic: Ambient, Burst, Vortex, Fountain, Rain)
class Particle {
  constructor(mode = 'ambient') {
    this.mode = mode;
    this.alpha = 1;
    
    if (mode === 'burst') {
      this.x = width / 2;
      this.y = height / 2;
      const angle = Math.random() * Math.PI * 2;
      const speed = Math.random() * 5 + 2;
      this.vx = Math.cos(angle) * speed;
      this.vy = Math.sin(angle) * speed;
      this.decay = 0.01 + Math.random() * 0.02;
      this.size = Math.random() * 3 + 1;
      
    } else if (mode === 'vortex') {
      const angle = Math.random() * Math.PI * 2;
      const r = Math.max(width, height) * 0.5; // Start far out
      this.x = width/2 + Math.cos(angle) * r;
      this.y = height/2 + Math.sin(angle) * r;
      // Velocity towards center
      this.vx = (width/2 - this.x) * 0.02;
      this.vy = (height/2 - this.y) * 0.02;
      this.decay = 0.005;
      this.size = Math.random() * 2;
      
    } else if (mode === 'fountain') {
      this.x = width / 2 + (Math.random() - 0.5) * 50;
      this.y = height;
      this.vx = (Math.random() - 0.5) * 2;
      this.vy = -(Math.random() * 10 + 5); // Shoot up
      this.gravity = 0.2;
      this.decay = 0.01;
      this.size = Math.random() * 3;
      
    } else if (mode === 'rain') {
      this.x = Math.random() * width;
      this.y = -10;
      this.vx = 0;
      this.vy = Math.random() * 10 + 5; // Fast down
      this.decay = 0.005;
      this.size = Math.random() * 2;
      this.color = '#0f0'; // Matrix style override possibility
      
    } else {
      // Ambient
      this.x = Math.random() * width;
      this.y = Math.random() * height;
      this.vx = (Math.random() - 0.5) * 0.2;
      this.vy = (Math.random() - 0.5) * 0.2;
      this.size = Math.random() * 1.5;
      this.alpha = Math.random() * 0.5;
      this.decay = 0;
    }
  }

  update() {
    if (this.mode === 'fountain') {
      this.vy += this.gravity;
    }

    this.x += this.vx;
    this.y += this.vy;
    
    if (this.mode !== 'ambient') {
      this.alpha -= this.decay;
      
      // Vortex specific: accelerate as they get closer?
      if (this.mode === 'vortex') {
         this.vx *= 1.02;
         this.vy *= 1.02;
      }
    } else {
      // Wrap ambient
      if (this.x < 0) this.x = width;
      if (this.x > width) this.x = 0;
      if (this.y < 0) this.y = height;
      if (this.y > height) this.y = 0;
    }
  }

  draw() {
    if (this.alpha <= 0) return;
    
    // Dynamic color based on mode
    let fillStyle;
    if (this.mode === 'rain') {
        fillStyle = `rgba(0, 255, 65, ${this.alpha})`;
    } else if (this.mode === 'ambient') {
        fillStyle = `rgba(255, 255, 255, ${this.alpha * 0.3})`;
    } else {
        fillStyle = `rgba(255, 255, 255, ${this.alpha})`;
    }
    
    ctx.fillStyle = fillStyle;
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
    ctx.fill();
    
    // Glow for active modes
    if (this.mode !== 'ambient' && this.mode !== 'rain') {
       ctx.shadowBlur = 10;
       ctx.shadowColor = "white";
       ctx.fill();
       ctx.shadowBlur = 0;
    }
  }
}

function initStars() {
  stars = [];
  for (let i = 0; i < STAR_COUNT; i++) {
    stars.push(new Star());
  }
}

function initParticles() {
  particles = [];
  for (let i = 0; i < 50; i++) { // Very few particles for clean look
    particles.push(new Particle());
  }
}

// Animation Loop
function animate(time) {
  const delta = time - lastTime;
  lastTime = time;
  fpsCounter.textContent = Math.round(1000 / delta) || 60;

  // Clear Canvas
  // Intro: Trail effect. Interface: Clean clear.
  if (!interfaceActive) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
    ctx.fillRect(0, 0, width, height);
  } else {
    ctx.clearRect(0, 0, width, height); // Transparent for CSS background
  }

  if (!interfaceActive) {
    // --- INTRO MODE (WARP) ---
    let targetSpeed = BASE_SPEED;
    
    if (scrollProgress > 0) {
      // Exponential warp speed
      targetSpeed = BASE_SPEED + Math.pow(scrollProgress, 5) * WARP_FACTOR;
    }

    warpSpeed += (targetSpeed - warpSpeed) * 0.1;

    // Disegno stelle ottimizzato
    stars.forEach(star => {
      star.update(warpSpeed);
      star.draw();
    });
  } else {
    // --- INTERFACE MODE (VOID) ---
    // Just subtle floating particles
    particles.forEach(p => {
      p.update();
      p.draw();
    });
    
    // Render Hologram if active
    if (currentHologram) {
      currentHologram.update();
      currentHologram.draw(ctx, width, height);
    }
  }

  requestAnimationFrame(animate);
}

// Scroll Handler
window.addEventListener('wheel', (e) => {
  if (interfaceActive) return;

  const delta = e.deltaY * 0.0008; // Slower scroll for precision
  scrollProgress += delta;

  if (scrollProgress < 0) scrollProgress = 0;
  if (scrollProgress > 1.1) scrollProgress = 1.1;

  updateLayers();
}, { passive: true });

// Touch support
let touchStartY = 0;
window.addEventListener('touchstart', e => touchStartY = e.touches[0].clientY);
window.addEventListener('touchmove', e => {
  if (interfaceActive) return;
  const delta = (touchStartY - e.touches[0].clientY) * 0.002;
  scrollProgress += delta;
  touchStartY = e.touches[0].clientY;
  updateLayers();
});

function updateLayers() {
  const clamped = Math.max(0, Math.min(scrollProgress, 1));
  
  // The "Fly-Through" Curve - OPTIMIZED
  // Scale max 20x invece di 80x. L'effetto è identico ma molto più leggero.
  const eased = Math.pow(clamped, 4); 
  const scale = 1 + eased * 20; 
  
  // Opacity fade out anticipato per nascondere il trucco dello scale ridotto
  const opacity = clamped > 0.7 ? 1 - ((clamped - 0.7) * 4) : 1;
  
  introLayer.style.transform = `scale(${scale}) translateZ(0)`;
  introLayer.style.opacity = Math.max(0, opacity);
  
  // RIMOSSO: Blur dinamico (causa lag estremo)
  // L'effetto di attraversamento è dato dallo scale massiccio + opacity
  introLayer.style.filter = 'none';

  if (scrollProgress > 0.98 && !interfaceActive) {
    activateInterface();
  }
}

function activateInterface() {
  interfaceActive = true;
  introLayer.classList.add('hidden');
  document.body.classList.add('interface-mode');

  interfaceLayer.classList.remove('hidden');
  
  setTimeout(() => {
    interfaceLayer.classList.add('revealed');
    // FIX: Nascondi definitivamente il layer intro per evitare ghosting
    introLayer.style.display = 'none';
  }, 1000); // Aspetta la fine della transizione CSS
  
  // Boot sequence with Decode Effect
  setTimeout(() => log('SYSTEM BOOT SEQUENCE INITIATED...', 'system'), 800);
  setTimeout(() => log('NEURAL LINK ESTABLISHED.', 'system'), 1600);
  
  setTimeout(() => {
    typeWriter('Ciao. Sono Z-32.', 'agent');
  }, 2500);
  
  setTimeout(() => {
    typeWriter('Il mio core è attivo. Come posso assisterti?', 'agent');
    cmdInput.focus();
  }, 4000);
}

// --- DECODE TEXT EFFECT ---
const CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789@#$%^&*';

function typeWriter(text, type = 'agent') {
  const div = document.createElement('div');
  div.className = `msg ${type}`;
  terminalOutput.appendChild(div);
  
  // If system, just show it
  if (type === 'system') {
    div.textContent = text;
    div.style.opacity = 1;
    return;
  }

  // Decode effect for Agent
  let iterations = 0;
  const maxIterations = 2; // How many scrambles per letter
  let currentText = '';
  let targetText = text;
  let index = 0;
  
  div.style.opacity = 1;

  const interval = setInterval(() => {
    let display = '';
    
    // Construct the string:
    // 1. Solved part
    // 2. Scrambling part (1 char)
    // 3. Empty rest
    
    if (index < targetText.length) {
      // Scramble current char
      const randomChar = CHARS[Math.floor(Math.random() * CHARS.length)];
      display = targetText.substring(0, index) + randomChar;
      
      iterations++;
      if (iterations > maxIterations) {
        index++;
        iterations = 0;
      }
    } else {
      display = targetText;
      clearInterval(interval);
    }
    
    div.textContent = display;
    terminalOutput.scrollTop = terminalOutput.scrollHeight;
    
    // Trigger subtle entity pulse (Organic Breathing)
    // Non facciamo nulla qui, la classe .speaking gestisce il glow costante
    
  }, 10); // Speed of decoding
  
  // Attiva lo stato "Speaking"
  const core = document.querySelector('.core-inner');
  core.classList.add('speaking');
  
  // Disattiva quando ha finito (approssimativo basato sulla lunghezza)
  const duration = text.length * 10 + 500;
  setTimeout(() => {
    core.classList.remove('speaking');
  }, duration);
}

function log(text, type) {
  // Simple wrapper for system messages
  const div = document.createElement('div');
  div.className = `msg ${type}`;
  div.textContent = text;
  div.style.opacity = 1;
  terminalOutput.appendChild(div);
  terminalOutput.scrollTop = terminalOutput.scrollHeight;
}

// RIMOSSO: pulseEntity (vecchia logica a scatti)

// Chat History Context
// --- AGENT CORE SYSTEM ---

let chatHistory = [];
let isProcessing = false;

// AUDIO SYSTEM
const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
function playSound(type) {
  if (audioCtx.state === 'suspended') audioCtx.resume();
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.connect(gain);
  gain.connect(audioCtx.destination);
  
  const now = audioCtx.currentTime;
  
  // Randomize pitch slightly for organic feel
  const pitchMod = (Math.random() - 0.5) * 50; 
  
  if (type === 'alert') {
    osc.type = 'square';
    osc.frequency.setValueAtTime(440 + pitchMod, now);
    osc.frequency.exponentialRampToValueAtTime(880 + pitchMod, now + 0.1);
    gain.gain.setValueAtTime(0.1, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.3);
    osc.start(now);
    osc.stop(now + 0.3);
  } else if (type === 'processing') {
    osc.type = 'sine';
    osc.frequency.setValueAtTime(800 + pitchMod, now);
    osc.frequency.linearRampToValueAtTime(1200 + pitchMod, now + 0.1);
    gain.gain.setValueAtTime(0.05, now);
    gain.gain.linearRampToValueAtTime(0, now + 0.1);
    osc.start(now);
    osc.stop(now + 0.1);
  } else if (type === 'success') {
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(440 + pitchMod, now);
    osc.frequency.setValueAtTime(554 + pitchMod, now + 0.1); // C#
    gain.gain.setValueAtTime(0.1, now);
    gain.gain.linearRampToValueAtTime(0, now + 0.4);
    osc.start(now);
    osc.stop(now + 0.4);
  }
}

// HOLOGRAM SYSTEM
let currentHologram = null;
class Hologram {
  constructor(type, color) {
    this.type = type;
    this.color = color;
    this.rotation = 0;
    this.points = [];
    this.opacity = 0; 
    this.fadingOut = false;
    
    // Dynamic Movement
    this.rotSpeedX = (Math.random() - 0.5) * 0.02;
    this.rotSpeedY = (Math.random() - 0.5) * 0.02;
    this.wobblePhase = 0;
    
    this.init();
  }
  init() {
    if (this.type === 'cube') {
      for(let x=-1; x<=1; x+=2)
        for(let y=-1; y<=1; y+=2)
          for(let z=-1; z<=1; z+=2)
            this.points.push({x:x*100, y:y*100, z:z*100});
    } else if (this.type === 'sphere') {
       for(let i=0; i<50; i++) {
         const theta = Math.random() * Math.PI * 2;
         const phi = Math.acos((Math.random() * 2) - 1);
         const r = 100;
         this.points.push({
           x: r * Math.sin(phi) * Math.cos(theta),
           y: r * Math.sin(phi) * Math.sin(theta),
           z: r * Math.cos(phi)
         });
       }
    } else if (this.type === 'dna') {
       for(let i=0; i<40; i++) {
         const y = (i - 20) * 10;
         const angle = i * 0.5;
         const r = 50;
         this.points.push({ x: Math.cos(angle)*r, y: y, z: Math.sin(angle)*r });
         this.points.push({ x: Math.cos(angle+Math.PI)*r, y: y, z: Math.sin(angle+Math.PI)*r });
       }
    }
  }
  update() {
    this.rotation += 0.01;
    this.wobblePhase += 0.05;
    
    if (this.fadingOut) {
        this.opacity -= 0.02;
    } else if (this.opacity < 1) {
        this.opacity += 0.02;
    }
  }
  draw(ctx, width, height) {
    if (this.opacity <= 0) return;
    
    ctx.save();
    ctx.globalAlpha = this.opacity;
    ctx.strokeStyle = this.color;
    ctx.lineWidth = 1;
    ctx.shadowBlur = 10;
    ctx.shadowColor = this.color;
    
    ctx.beginPath();
    const cx = width/2;
    const cy = height/2;
    
    // Dynamic rotation matrix
    const cosX = Math.cos(this.rotation + this.rotSpeedX * 100);
    const sinX = Math.sin(this.rotation + this.rotSpeedX * 100);
    const cosY = Math.cos(this.rotation + this.rotSpeedY * 100);
    const sinY = Math.sin(this.rotation + this.rotSpeedY * 100);
    
    this.points.forEach(p => {
      // Apply wobble
      let wobble = Math.sin(this.wobblePhase + p.y * 0.05) * 2;
      
      // 3D Rotation
      let y = p.y * cosX - p.z * sinX;
      let z = p.y * sinX + p.z * cosX;
      let x = p.x * cosY - z * sinY;
      z = p.x * sinY + z * cosY;
      
      let scale = 300 / (300 + z);
      let px = cx + (x + wobble) * scale;
      let py = cy + y * scale;
      
      // Draw small dots at vertices
      ctx.moveTo(px+2, py);
      ctx.arc(px, py, 2, 0, Math.PI*2);
    });
    ctx.stroke();
    ctx.restore();
  }
}

// Tool Registry (Client-Side Execution of Server Intent)
const tools = {
  set_theme: ({ color }) => {
    const themes = {
      cyan: { p: '#00f3ff', bg: '#000000' },
      green: { p: '#00ff41', bg: '#001100' },
      red: { p: '#ff003c', bg: '#110000' },
      purple: { p: '#bc13fe', bg: '#0a0011' },
      white: { p: '#ffffff', bg: '#111111' },
      cyberpunk: { p: '#fcee0a', bg: '#0b0a12' },
      void: { p: '#444444', bg: '#000000' },
      biolum: { p: '#00ffaa', bg: '#001a1a' }
    };
    const t = themes[color] || themes.cyan;
    document.documentElement.style.setProperty('--primary-color', t.p);
    document.body.style.backgroundColor = t.bg;
    document.body.style.color = t.p;
    playSound('success');
    return `Theme set to ${color}`;
  },
  
  clear_terminal: () => {
    terminalOutput.innerHTML = '';
    playSound('processing');
    return 'Terminal cleared.';
  },
  
  trigger_glitch: ({ intensity }) => {
    document.body.classList.add('glitch-active');
    playSound('alert');
    setTimeout(() => document.body.classList.remove('glitch-active'), intensity === 'high' ? 1000 : 500);
    return 'Glitch executed.';
  },
  
  spawn_particles: ({ count }) => {
    // Spawn Burst Particles with random variation
    const modes = ['burst', 'vortex', 'fountain', 'rain'];
    const selectedMode = modes[Math.floor(Math.random() * modes.length)];
    
    for(let i=0; i<count; i++) particles.push(new Particle(selectedMode));
    playSound('processing');
    return `Spawned ${count} particles (${selectedMode}).`;
  },
  
  play_sound: ({ type }) => {
    playSound(type);
    return `Sound ${type} played.`;
  },
  
  render_hologram: ({ type, color }) => {
    currentHologram = new Hologram(type, color || '#00f3ff');
    playSound('processing');
    setTimeout(() => { 
        if(currentHologram) currentHologram.fadingOut = true; 
        setTimeout(() => { currentHologram = null; }, 2000); // Wait for fade out
    }, 5000);
    return `Hologram ${type} rendered.`;
  },
  
  system_alert: ({ title, message }) => {
    const el = document.querySelector('.system-alert');
    el.querySelector('.alert-title').textContent = title;
    el.querySelector('.alert-msg').textContent = message;
    el.classList.add('visible');
    playSound('alert');
    setTimeout(() => el.classList.remove('visible'), 3000);
    return 'Alert displayed.';
  },
  
  analyze_network: () => {
    const overlay = document.querySelector('.scan-overlay');
    const line = document.querySelector('.scan-line');
    overlay.style.display = 'block';
    line.style.display = 'block';
    playSound('processing');
    setTimeout(() => {
      overlay.style.display = 'none';
      line.style.display = 'none';
    }, 4000);
    return 'Network analysis complete.';
  }
};

// Input Handling
cmdInput.addEventListener('keydown', async (e) => {
  if (e.key === 'Enter' && !isProcessing) {
    const cmd = cmdInput.value.trim();
    if (!cmd) return;
    
    log(cmd, 'user');
    cmdInput.value = '';
    isProcessing = true;
    
    await processUserMessage(cmd);
    
    isProcessing = false;
    // Keep focus
    setTimeout(() => cmdInput.focus(), 100);
  }
});

async function processUserMessage(message) {
  log('TRANSMITTING DATA...', 'system');
  
  try {
    const payload = {
      message: message,
      messages: chatHistory
    };

    const response = await fetch('https://web-production-f8a2c.up.railway.app/api/agents/agent_6b997eee/chat', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer sk_agent_b4dec41a107d4047b5b5a885e416a4e2'
      },
      body: JSON.stringify(payload)
    });

    if (!response.ok) throw new Error(`Server error: ${response.status}`);

    const data = await response.json();
    
    // Update History
    if (data.messages) {
      // Check for new TOOL outputs to execute UI actions
      // We look at messages that are newer than our current history length (approx)
      // or just scan the last few messages.
      
      const newMessages = data.messages; // In a real app, we'd diff properly
      
      // Scan for tool outputs
      for (const msg of newMessages) {
        if (msg.role === 'tool') {
          try {
            // The content is the JSON returned by the Python tool
            const toolOutput = typeof msg.content === 'string' ? JSON.parse(msg.content) : msg.content;
            
            if (toolOutput.ui_action && tools[toolOutput.ui_action]) {
              // Prevent re-execution of old actions? 
              // For simplicity, we execute. In prod, check message IDs.
              
              // Check if we already executed this specific tool message?
              // Since we replace chatHistory, we might re-execute. 
              // Let's assume the API returns the full history.
              // We need a way to track processed tool calls.
              // For this demo, we'll just execute the LAST tool call if it's new.
            }
          } catch (e) {
            // Not JSON or not our tool
          }
        }
      }
      
      // Better approach: Just process the LAST message if it's a tool, 
      // OR process all tool messages that appear after the last user message.
      
      let lastUserIdx = -1;
      for (let i = newMessages.length - 1; i >= 0; i--) {
        if (newMessages[i].role === 'user') {
          lastUserIdx = i;
          break;
        }
      }
      
      const relevantMessages = lastUserIdx >= 0 ? newMessages.slice(lastUserIdx + 1) : newMessages;
      
      for (const msg of relevantMessages) {
        if (msg.role === 'tool') {
           try {
            let content = msg.content;
            let toolOutput;

            if (typeof content === 'string') {
                // Try parsing directly first
                try {
                    toolOutput = JSON.parse(content);
                } catch (e) {
                    // Failed. Try extracting JSON from string (e.g. if prefixed with "Tool: ...")
                    const jsonMatch = content.match(/\{[\s\S]*\}/);
                    if (jsonMatch) {
                        toolOutput = JSON.parse(jsonMatch[0]);
                    } else {
                        // Fallback: If it's not JSON, maybe it's just a text log from the tool?
                        // Don't throw error, just log it and ignore UI action
                        console.warn("Non-JSON tool output received:", content);
                        return; // Skip this message
                    }
                }
            } else {
                toolOutput = content;
            }
            
            if (toolOutput && toolOutput.ui_action && tools[toolOutput.ui_action]) {
               // log(`SYSTEM: RECEIVED COMMAND ${toolOutput.ui_action.toUpperCase()}`, 'system');
               tools[toolOutput.ui_action](toolOutput.params || {});
            }
           } catch (e) { 
               console.error('Tool parse error', e);
               
               // Send log to server
               fetch('/log', {
                   method: 'POST',
                   headers: { 'Content-Type': 'application/json' },
                   body: JSON.stringify({
                       error: e.toString(),
                       content: msg.content
                   })
               }).catch(err => console.error("Failed to send log to server", err));
           }
        }
      }

      chatHistory = data.messages;
    }

    const agentResponse = data.response;
    
    // 1. Check for UI Action JSON in text (Fallback for when agent embeds JSON in text)
    // Matches { "ui_action": ... }
    const jsonMatch = agentResponse.match(/\{[\s\S]*"ui_action"[\s\S]*\}/);
    let textToDisplay = agentResponse;
    
    if (jsonMatch) {
      // Always remove the JSON from display to maintain immersion
      textToDisplay = textToDisplay.replace(jsonMatch[0], '').trim();
      
      try {
        const cleanJson = jsonMatch[0].replace(/```json|```/g, '').trim();
        const actionData = JSON.parse(cleanJson);
        
        // Handle composite actions (e.g. "set_theme+play_sound")
        const actions = actionData.ui_action.split('+').map(s => s.trim());
        
        actions.forEach(action => {
            if (tools[action]) {
                // log(`EXECUTING SUBROUTINE: ${action.toUpperCase()}...`, 'system');
                tools[action](actionData.params || {});
            } else {
                console.warn(`Unknown tool action: ${action}`);
            }
        });
        
      } catch (e) {
        console.warn('Failed to parse UI Action JSON from text', e);
      }
    }

    // 2. Normal Text Response
    if (textToDisplay) {
      typeWriter(textToDisplay, 'agent');
    }

  } catch (error) {
    console.error(error);
    typeWriter('ERRORE CRITICO: CONNESSIONE AL NUCLEO PERSA.', 'system');
  }
}

// Init
resize();
initStars();
initParticles();
animate(0);
