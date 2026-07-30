import React, { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "motion/react";
import { Play, Pause, Music, Volume2, ChevronUp, ChevronDown, Check, Smartphone, Info, Upload, Loader2 } from "lucide-react";

interface Track {
  id: string;
  name: string;
  description: string;
  tempo?: number;
  url?: string;
}

const TRACKS: Track[] = [
  { id: "ambient_dreams", name: "Dreamy Synth Atmosphere", description: "Deep cinematic spatial chords & shimmering pads", tempo: 70 },
  { id: "acoustic_breeze", name: "Acoustic Breeze Vibe", description: "Beautiful acoustic guitar & synth background", tempo: 85 },
  { id: "lofi_lounge", name: "Lo-Fi Lounge Chill", description: "Mellow chillhop beats with ambient keys", tempo: 80 },
  { id: "ambient", name: "Ethereal Space Pads", description: "Live procedural synth chords & plucks", tempo: 75 },
  { id: "lofi", name: "Cyberpunk Lofi Chill", description: "Live procedural sub-bass & warm Rhodes", tempo: 88 },
  { id: "retro", name: "Retro Chiptune Pulse", description: "Live procedural arpeggiated 8-bit pulse", tempo: 110 }
];

class AmbientSynthEngine {
  private ctx: AudioContext | null = null;
  private isPlaying: boolean = false;
  private timer: any = null;
  private volumeNode: GainNode | null = null;
  private currentTrack: string = "ambient";
  private tempo: number = 75;
  private currentStep: number = 0;
  private scale: number[] = [60, 62, 64, 67, 69, 72, 74, 76, 79, 81]; // Pentatonic major scale
  private delayNode: DelayNode | null = null;
  private onBeatTrigger: (step: number) => void = () => {};

  constructor() {}

  setOnBeat(callback: (step: number) => void) {
    this.onBeatTrigger = callback;
  }

  resumeIfSuspended() {
    if (this.ctx && this.ctx.state === "suspended") {
      try {
        this.ctx.resume();
      } catch (e) {}
    }
  }

  start(trackId: string, volume: number, onBeat: (step: number) => void) {
    this.stop();
    this.onBeatTrigger = onBeat;

    const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioContextClass) return;
    
    const context = new AudioContextClass();
    this.ctx = context;
    
    // Synchronously resume audio context within user gesture loop
    if (context.state === "suspended") {
      try {
        context.resume();
        console.log("[Synth] AudioContext resume triggered. State:", context.state);
      } catch (err) {
        console.error("[Synth] Failed to resume AudioContext:", err);
      }
    }

    this.isPlaying = true;
    this.currentTrack = trackId;
    
    const track = TRACKS.find(t => t.id === trackId);
    this.tempo = (track && track.tempo) ? track.tempo : 80;

    // Setup master gain node with clear, rich volume
    this.volumeNode = context.createGain();
    this.volumeNode.gain.setValueAtTime(volume * 1.0, context.currentTime);

    // Setup feedback delay node
    this.delayNode = context.createDelay();
    this.delayNode.delayTime.setValueAtTime(0.35, context.currentTime);
    const delayFeedback = context.createGain();
    delayFeedback.gain.setValueAtTime(0.35, context.currentTime);

    this.delayNode.connect(delayFeedback);
    delayFeedback.connect(this.delayNode);

    // Connect routing
    this.volumeNode.connect(context.destination);
    this.delayNode.connect(this.volumeNode);

    // Initialize schedule time
    let nextNoteTime = context.currentTime + 0.05;
    const stepDuration = 60 / this.tempo / 2; // Eighth notes

    const scheduler = () => {
      if (!this.isPlaying || this.ctx !== context) return;
      
      // Auto-resume fallback if browser suspended it again
      if (context.state === "suspended") {
        context.resume().catch((err) => console.error("[Synth] Auto-resume failed:", err));
        nextNoteTime = context.currentTime + 0.05;
        this.timer = setTimeout(scheduler, 100);
        return;
      }

      while (nextNoteTime < context.currentTime + 0.1) {
        this.playStep(nextNoteTime);
        nextNoteTime += stepDuration;
      }
      this.timer = setTimeout(scheduler, 25);
    };

    scheduler();
  }

  stop() {
    this.isPlaying = false;
    if (this.timer) clearTimeout(this.timer);
    if (this.ctx) {
      try {
        this.ctx.close();
      } catch (err) {
        console.error(err);
      }
      this.ctx = null;
    }
  }

  setVolume(volume: number) {
    if (this.volumeNode && this.ctx) {
      this.volumeNode.gain.linearRampToValueAtTime(volume * 1.0, this.ctx.currentTime + 0.05);
    }
  }

  private mtof(note: number): number {
    return 440 * Math.pow(2, (note - 69) / 12);
  }

  private playStep(time: number) {
    if (!this.ctx || !this.volumeNode) return;

    this.currentStep = (this.currentStep + 1) % 16;
    
    // Trigger callback safely in visualizer
    setTimeout(() => {
      if (this.isPlaying) this.onBeatTrigger(this.currentStep);
    }, Math.max(0, (time - this.ctx!.currentTime) * 1000));

    if (this.currentTrack === "ambient_dreams" || this.currentTrack === "ambient") {
      // Deep cinematic spatial synth chords + shimmering pads
      if (this.currentStep % 8 === 0) {
        const chords = [
          [48, 55, 60, 64, 67, 71], // Cmaj9
          [45, 52, 57, 60, 64, 69], // Am9
          [41, 48, 53, 57, 60, 65], // Fmaj7
          [43, 50, 55, 59, 62, 67]  // Gmaj9
        ];
        const chord = chords[Math.floor(this.currentStep / 8) % chords.length];
        chord.forEach((note) => {
          this.triggerOscillator(note - 12, time, 4.0, 0.18, "sine");
          this.triggerOscillator(note, time, 3.5, 0.12, "triangle");
        });
      }
      if (this.currentStep % 2 === 0 && Math.random() < 0.6) {
        const sparkleNotes = [72, 74, 76, 79, 81, 84, 86, 88];
        const note = sparkleNotes[Math.floor(Math.random() * sparkleNotes.length)];
        this.triggerOscillator(note, time, 1.8, 0.08, "sine");
      }
    } else if (this.currentTrack === "acoustic_breeze") {
      // Warm acoustic guitar/key arpeggios
      const acousticSeq = [55, 60, 64, 67, 60, 64, 67, 72, 57, 60, 64, 69, 60, 64, 69, 72];
      const note = acousticSeq[this.currentStep % acousticSeq.length];
      this.triggerOscillator(note, time, 0.9, 0.22, "triangle");
      if (this.currentStep % 4 === 0) {
        this.triggerOscillator(note - 24, time, 1.6, 0.28, "sine");
      }
    } else if (this.currentTrack === "lofi_lounge" || this.currentTrack === "lofi") {
      // Lofi lounge chill
      if (this.currentStep % 4 === 0) {
        const bassPattern = [45, 45, 41, 43, 45, 45, 48, 47];
        const note = bassPattern[(this.currentStep / 4) % bassPattern.length];
        this.triggerOscillator(note - 12, time, 1.4, 0.32, "sine");
      }
      if (this.currentStep % 8 === 2) {
        const chords = [
          [57, 60, 64, 67], // Am7
          [53, 57, 60, 64], // Fmaj7
          [55, 59, 62, 65], // G7
          [57, 60, 64, 67]  // Am7
        ];
        const chord = chords[Math.floor(this.currentStep / 8) % chords.length];
        chord.forEach((note) => {
          this.triggerOscillator(note, time, 2.5, 0.16, "triangle");
        });
      }
      if (this.currentStep % 2 === 1) {
        this.triggerNoise(time, 0.03, 0.015);
      }
    } else if (this.currentTrack === "retro") {
      // Retro 8-bit Pulse
      if (this.currentStep % 2 === 0) {
        const bassLine = [36, 43, 36, 41, 38, 43, 36, 48];
        const bassNote = bassLine[(this.currentStep / 2) % bassLine.length];
        this.triggerOscillator(bassNote, time, 0.22, 0.24, "sawtooth");
      }
      if (this.currentStep % 4 === 1 || Math.random() < 0.25) {
        const melody = [60, 64, 67, 72, 67, 64, 60, 62, 67, 74, 76, 79];
        const note = melody[this.currentStep % melody.length];
        this.triggerOscillator(note + (Math.random() < 0.15 ? 12 : 0), time, 0.15, 0.12, "square");
      }
    }
  }

  private triggerOscillator(note: number, time: number, duration: number, volume: number, type: OscillatorType) {
    if (!this.ctx || !this.volumeNode || !this.delayNode) return;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(this.mtof(note), time);

    gain.gain.setValueAtTime(0, time);
    gain.gain.linearRampToValueAtTime(volume, time + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, time + duration);

    osc.connect(gain);
    gain.connect(this.volumeNode);
    gain.connect(this.delayNode);

    osc.start(time);
    osc.stop(time + duration);
  }

  private triggerNoise(time: number, duration: number, volume: number) {
    if (!this.ctx || !this.volumeNode) return;

    const bufferSize = this.ctx.sampleRate * duration;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = "highpass";
    filter.frequency.setValueAtTime(8000, time);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + duration);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.volumeNode);

    noise.start(time);
    noise.stop(time + duration);
  }
}

// Global static audio synth instance to preserve audio context across react hot updates
const globalSynth = new AmbientSynthEngine();

export default function SuperMusicPlayer() {
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTrackId, setCurrentTrackId] = useState<string>(() => {
    try {
      return localStorage.getItem("selected_music_track") || "ambient_dreams";
    } catch {
      return "ambient_dreams";
    }
  });
  const [volume, setVolume] = useState<number>(() => {
    try {
      const saved = localStorage.getItem("music_player_volume");
      return saved !== null ? parseFloat(saved) : 1.0;
    } catch {
      return 1.0;
    }
  });
  const [isMinimized, setIsMinimized] = useState(true);
  const [beatPulse, setBeatPulse] = useState(0);
  const [showInfo, setShowInfo] = useState(false);
  
  // Custom uploaded music states
  const [uploadedTracks, setUploadedTracks] = useState<Track[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");

  const visualizerBars = useRef<number[]>(Array.from({ length: 8 }, () => 20));
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const playPromiseRef = useRef<Promise<void> | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const isPlayingRef = useRef(false);
  const currentTrackIdRef = useRef(currentTrackId);
  const volumeRef = useRef(volume);
  const hasAutoPlayedRef = useRef(false);

  useEffect(() => {
    isPlayingRef.current = isPlaying;
  }, [isPlaying]);

  useEffect(() => {
    currentTrackIdRef.current = currentTrackId;
  }, [currentTrackId]);

  useEffect(() => {
    volumeRef.current = volume;
  }, [volume]);

  const allTracks = [...TRACKS, ...uploadedTracks];

  // Helper to pause active audio only after its play promise resolves to avoid DOMException
  const pauseAudioSafely = () => {
    if (audioRef.current) {
      const audio = audioRef.current;
      if (playPromiseRef.current) {
        playPromiseRef.current
          .then(() => {
            audio.pause();
          })
          .catch(() => {
            try {
              audio.pause();
            } catch (e) {}
          });
      } else {
        audio.pause();
      }
    }
  };

  // Fetch uploaded audio files from downloads workspace
  const fetchUploadedTracks = async () => {
    try {
      const res = await fetch("/api/downloads");
      if (res.ok) {
        const files = await res.json();
        const musicFiles = files.filter((f: any) => {
          const name = f.filename.toLowerCase();
          return name.endsWith(".mp3") || name.endsWith(".wav") || name.endsWith(".m4a") || name.endsWith(".ogg") || name.endsWith(".mpeg");
        });
        const tracks = musicFiles.map((f: any) => ({
          id: `upload-${f.filename}`,
          name: f.filename.replace(/_/g, " ").replace(/\.[^/.]+$/, ""), // remove ext
          description: `Custom Uploaded Audio File`,
          url: f.url
        }));
        setUploadedTracks(tracks);
      }
    } catch (err) {
      console.error("Failed to load custom tracks:", err);
    }
  };

  useEffect(() => {
    fetchUploadedTracks();
    
    // Procedural beat listener
    globalSynth.setOnBeat((step) => {
      setBeatPulse(step);
      visualizerBars.current = visualizerBars.current.map(() => Math.floor(Math.random() * 35) + 5);
    });

    return () => {
      // Cleanup custom stream on destroy
      globalSynth.stop();
      if (audioRef.current) {
        const audio = audioRef.current;
        if (playPromiseRef.current) {
          playPromiseRef.current
            .then(() => {
              audio.pause();
            })
            .catch(() => {
              try {
                audio.pause();
              } catch (e) {}
            });
        } else {
          audio.pause();
        }
      }
    };
  }, []);

  // Visualizer bar updates for non-procedural custom streams
  useEffect(() => {
    let animId: any;
    const animate = () => {
      if (isPlaying) {
        setBeatPulse(prev => (prev + 1) % 16);
        visualizerBars.current = visualizerBars.current.map(() => Math.floor(Math.random() * 35) + 5);
      }
      animId = setTimeout(animate, 220);
    };
    animate();
    return () => clearTimeout(animId);
  }, [isPlaying]);

  // Audio track controller
  const playAudioTrack = (trackUrl: string) => {
    globalSynth.stop();
    pauseAudioSafely();

    const audio = new Audio(trackUrl);
    audio.loop = true;
    audio.volume = volumeRef.current;
    audioRef.current = audio;

    const promise = audio.play();
    playPromiseRef.current = promise;

    promise
      .then(() => {
        if (audioRef.current === audio) {
          setIsPlaying(true);
        }
      })
      .catch((err) => {
        if (err.name !== "AbortError" && !err.message?.includes("interrupted")) {
          console.log("Audio playback deferred until user interaction:", err.message);
        }
        if (audioRef.current === audio) {
          setIsPlaying(false);
        }
      });
  };

  const startTrack = (trackId: string, urlOverride?: string) => {
    const list = [...TRACKS, ...uploadedTracks];
    const track = list.find(t => t.id === trackId) || list[0] || TRACKS[0];
    const targetUrl = urlOverride || track.url;

    if (targetUrl) {
      playAudioTrack(targetUrl);
    } else {
      pauseAudioSafely();
      try {
        globalSynth.start(track.id, volumeRef.current, (step) => {
          setBeatPulse(step);
          visualizerBars.current = visualizerBars.current.map(() => Math.floor(Math.random() * 35) + 5);
        });
        setIsPlaying(true);
      } catch (err) {
        console.error("Failed to start synth engine:", err);
      }
    }
  };

  // Auto-play selected track on mount + fallback on first user gesture (to bypass browser autoplay blocks)
  useEffect(() => {
    const triggerAutoPlay = () => {
      const selectedId = currentTrackIdRef.current;
      const list = [...TRACKS, ...uploadedTracks];
      const track = list.find(t => t.id === selectedId) || list[0];
      if (track) {
        startTrack(track.id, track.url);
      }
    };

    // Trigger initial autoplay
    if (!hasAutoPlayedRef.current) {
      triggerAutoPlay();
      hasAutoPlayedRef.current = true;
    }

    // Attach user gesture listener with capture phase as fallback for initial unmuted autoplay block
    const handleFirstUserInteraction = () => {
      globalSynth.resumeIfSuspended();
      if (!isPlayingRef.current) {
        triggerAutoPlay();
      }
    };

    window.addEventListener("click", handleFirstUserInteraction, { capture: true });
    window.addEventListener("touchstart", handleFirstUserInteraction, { capture: true });
    window.addEventListener("pointerdown", handleFirstUserInteraction, { capture: true });
    window.addEventListener("mousedown", handleFirstUserInteraction, { capture: true });
    window.addEventListener("keydown", handleFirstUserInteraction, { capture: true });
    window.addEventListener("scroll", handleFirstUserInteraction, { capture: true });

    return () => {
      window.removeEventListener("click", handleFirstUserInteraction, { capture: true });
      window.removeEventListener("touchstart", handleFirstUserInteraction, { capture: true });
      window.removeEventListener("pointerdown", handleFirstUserInteraction, { capture: true });
      window.removeEventListener("mousedown", handleFirstUserInteraction, { capture: true });
      window.removeEventListener("keydown", handleFirstUserInteraction, { capture: true });
      window.removeEventListener("scroll", handleFirstUserInteraction, { capture: true });
    };
  }, [uploadedTracks]);

  const handlePlayPause = () => {
    if (isPlaying) {
      globalSynth.stop();
      pauseAudioSafely();
      setIsPlaying(false);
    } else {
      startTrack(currentTrackId);
    }
  };

  const selectTrack = (trackId: string, trackUrl?: string) => {
    setCurrentTrackId(trackId);
    try {
      localStorage.setItem("selected_music_track", trackId);
    } catch (e) {}

    // Instantly auto-play newly selected track
    startTrack(trackId, trackUrl);
  };

  const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = parseFloat(e.target.value);
    setVolume(val);
    try {
      localStorage.setItem("music_player_volume", val.toString());
    } catch (e) {}
    globalSynth.setVolume(val);
    if (audioRef.current) {
      audioRef.current.volume = val;
    }
  };

  const handleMusicUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const lowerName = file.name.toLowerCase();
    const isAudio = lowerName.endsWith(".mp3") || 
                    lowerName.endsWith(".wav") || 
                    lowerName.endsWith(".m4a") || 
                    lowerName.endsWith(".ogg") ||
                    lowerName.endsWith(".mpeg");

    if (!isAudio) {
      setUploadError("Only MP3, WAV, M4A, MPEG and OGG are supported.");
      return;
    }

    setIsUploading(true);
    setUploadError("");

    const reader = new FileReader();
    reader.onload = async (event) => {
      const base64Data = event.target?.result as string;
      try {
        const response = await fetch("/api/upload-music", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ filename: file.name, base64Data })
        });

        if (!response.ok) {
          const errData = await response.json();
          throw new Error(errData.error || "Upload failed");
        }

        const data = await response.json();
        await fetchUploadedTracks();

        // Select and play newly uploaded track instantly
        const newTrackId = `upload-${data.file.filename}`;
        selectTrack(newTrackId, data.file.url);
      } catch (err: any) {
        setUploadError(err.message || "Failed to upload track");
      } finally {
        setIsUploading(false);
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="fixed bottom-6 left-6 z-50 print:hidden font-sans">
      <AnimatePresence>
        {!isMinimized ? (
          <motion.div
            initial={{ opacity: 0, scale: 0.9, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9, y: 20 }}
            className="w-72 bg-[#0c0c0e]/95 border border-white/10 rounded-2xl p-4 shadow-2xl backdrop-blur-xl space-y-4"
          >
            {/* Header controls */}
            <div className="flex justify-between items-center">
              <div className="flex items-center space-x-2">
                <div className={`p-1.5 rounded-lg bg-teal-500/10 border border-teal-500/20 text-teal-400 ${isPlaying ? 'animate-spin' : ''}`} style={{ animationDuration: '4s' }}>
                  <Music className="w-4 h-4" />
                </div>
                <div>
                  <span className="text-[10px] font-bold text-teal-400 tracking-wider uppercase font-mono">CV Soundscape</span>
                  <p className="text-[11px] text-neutral-400 font-semibold truncate max-w-[150px]">
                    {allTracks.find(t => t.id === currentTrackId)?.name}
                  </p>
                </div>
              </div>

              <div className="flex items-center space-x-1.5">
                <button
                  onClick={() => setShowInfo(!showInfo)}
                  className="p-1 rounded-md text-neutral-500 hover:text-neutral-300 hover:bg-white/5 transition-colors cursor-pointer"
                  title="Mobile App Music Guide"
                >
                  <Info className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => setIsMinimized(true)}
                  className="p-1 rounded-md text-neutral-500 hover:text-neutral-300 hover:bg-white/5 transition-colors cursor-pointer"
                >
                  <ChevronDown className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {showInfo ? (
              <motion.div 
                initial={{ opacity: 0, y: -5 }} 
                animate={{ opacity: 1, y: 0 }} 
                className="bg-neutral-900/50 border border-neutral-800/80 rounded-xl p-3 space-y-2 text-[10px]"
              >
                <div className="flex items-center space-x-1.5 text-teal-400 font-bold">
                  <Smartphone className="w-3.5 h-3.5" />
                  <span>CV Sound Console</span>
                </div>
                <p className="text-neutral-400 leading-relaxed">
                  You can now stream gorgeous English atmospheric tracks or directly upload your own favorite MP3/WAV tracks to customize your background!
                </p>
                <div className="space-y-1 text-neutral-500">
                  <p>• Fast Base64 music uploads</p>
                  <p>• Seamless audio routing</p>
                  <p>• Real-time digital visualizers</p>
                </div>
                <button 
                  onClick={() => setShowInfo(false)}
                  className="w-full text-center bg-white/5 hover:bg-white/10 text-teal-400 font-bold py-1 rounded-lg mt-1 transition-colors cursor-pointer"
                >
                  Back to Player
                </button>
              </motion.div>
            ) : (
              <>
                {/* Visualizer bars */}
                <div className="h-8 bg-neutral-950/40 border border-neutral-900/50 rounded-xl px-3 flex items-center justify-between overflow-hidden">
                  <div className="flex items-end justify-center space-x-1 w-full h-6">
                    {visualizerBars.current.map((height, index) => (
                      <motion.div
                        key={index}
                        animate={{ height: isPlaying ? height : 3 }}
                        transition={{ type: "spring", stiffness: 300, damping: 15 }}
                        className={`w-1.5 rounded-full ${
                          beatPulse % 4 === 0 
                            ? "bg-gradient-to-t from-teal-500 to-indigo-500" 
                            : "bg-teal-400/80"
                        }`}
                        style={{ height: `${height}px` }}
                      />
                    ))}
                  </div>
                </div>

                {/* Main Play & Track Select Grid */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-3">
                    <button
                      onClick={handlePlayPause}
                      className={`flex-1 flex items-center justify-center space-x-1.5 py-2 px-3 rounded-xl font-bold text-xs transition-all cursor-pointer shadow-lg ${
                        isPlaying
                          ? "bg-gradient-to-r from-red-500/20 to-rose-600/20 text-rose-400 border border-rose-500/30 shadow-rose-500/5 hover:from-red-500/30 hover:to-rose-600/30"
                          : "bg-gradient-to-r from-teal-500 to-indigo-500 text-neutral-950 hover:opacity-90 shadow-teal-500/10"
                      }`}
                    >
                      {isPlaying ? (
                        <>
                          <Pause className="w-3.5 h-3.5 fill-current" />
                          <span>Pause Music</span>
                        </>
                      ) : (
                        <>
                          <Play className="w-3.5 h-3.5 fill-current" />
                          <span>Play Background Music</span>
                        </>
                      )}
                    </button>
                  </div>

                  {/* Volume Slider */}
                  <div className="flex items-center space-x-2 bg-white/5 border border-white/5 rounded-xl px-3 py-1.5">
                    <Volume2 className="w-3.5 h-3.5 text-neutral-500" />
                    <input
                      type="range"
                      min="0"
                      max="1"
                      step="0.05"
                      value={volume}
                      onChange={handleVolumeChange}
                      className="w-full h-1 bg-neutral-800 rounded-lg appearance-none cursor-pointer accent-teal-400"
                    />
                    <span className="text-[10px] font-mono text-neutral-500 w-6 text-right">
                      {Math.round(volume * 100)}%
                    </span>
                  </div>

                  {/* Track select lists */}
                  <div className="space-y-1">
                    <div className="flex justify-between items-center pr-1 mb-1">
                      <span className="text-[9px] font-bold text-neutral-500 uppercase tracking-wider font-mono">Select Atmosphere</span>
                      <div className="relative">
                        <input
                          type="file"
                          accept="audio/*"
                          ref={fileInputRef}
                          onChange={handleMusicUpload}
                          className="hidden"
                        />
                        <button
                          disabled={isUploading}
                          onClick={() => fileInputRef.current?.click()}
                          className="text-[9px] text-teal-400 hover:text-teal-300 font-bold flex items-center space-x-1 cursor-pointer disabled:opacity-50"
                        >
                          {isUploading ? (
                            <Loader2 className="w-2.5 h-2.5 animate-spin" />
                          ) : (
                            <Upload className="w-2.5 h-2.5" />
                          )}
                          <span>Upload Track</span>
                        </button>
                      </div>
                    </div>

                    {uploadError && (
                      <p className="text-[8px] text-red-400 font-mono text-center bg-red-950/20 border border-red-900/30 py-0.5 rounded">
                        {uploadError}
                      </p>
                    )}

                    <div className="grid grid-cols-1 gap-1 max-h-[140px] overflow-y-auto pr-1 scrollbar-thin">
                      {allTracks.map((track) => (
                        <button
                          key={track.id}
                          onClick={() => selectTrack(track.id, track.url)}
                          className={`w-full text-left p-1.5 px-2.5 rounded-xl text-[10px] transition-all flex justify-between items-center cursor-pointer border ${
                            currentTrackId === track.id
                              ? "bg-teal-500/5 border-teal-500/20 text-teal-300 font-semibold"
                              : "bg-transparent border-transparent text-neutral-400 hover:bg-white/5"
                          }`}
                        >
                          <div className="truncate pr-2">
                            <span>{track.name}</span>
                            <span className="block text-[8px] text-neutral-500 truncate font-sans font-normal mt-0.5">
                              {track.description}
                            </span>
                          </div>
                          {currentTrackId === track.id && (
                            <Check className="w-3 h-3 text-teal-400 flex-shrink-0" />
                          )}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </>
            )}
          </motion.div>
        ) : (
          /* Minimized tiny player with direct on/off toggle */
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className={`flex items-center bg-[#0c0c0e]/95 border border-white/10 rounded-full p-1.5 px-3.5 shadow-2xl backdrop-blur-xl transition-all ${
              isPlaying ? "shadow-teal-500/10 ring-1 ring-teal-500/20" : ""
            }`}
          >
            {/* Direct Play/Pause Toggle on Left */}
            <button
              onClick={handlePlayPause}
              className={`flex items-center space-x-1.5 p-1 px-2.5 rounded-full text-xs font-semibold cursor-pointer transition-all ${
                isPlaying 
                  ? "bg-teal-500/20 text-teal-300 hover:bg-teal-500/35" 
                  : "bg-white/5 text-neutral-400 hover:bg-white/10 hover:text-white"
              }`}
              title={isPlaying ? "Mute / Pause Background Music" : "Play Background Music"}
            >
              {isPlaying ? (
                <>
                  <Pause className="w-3.5 h-3.5 fill-current animate-pulse text-teal-400" />
                  <span className="text-[11px]">Music: ON</span>
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5 fill-current text-neutral-400" />
                  <span className="text-[11px]">Music: OFF</span>
                </>
              )}
            </button>

            {/* Separator line */}
            <div className="w-[1px] h-4 bg-white/10 mx-2" />

            {/* Expand / Details on Right */}
            <button
              onClick={() => setIsMinimized(false)}
              className="flex items-center space-x-1 p-1 hover:bg-white/5 rounded-md text-neutral-500 hover:text-neutral-300 transition-colors cursor-pointer text-[11px] font-medium"
              title="Open soundscapes controller"
            >
              <Music className="w-3.5 h-3.5 text-indigo-400 animate-pulse" />
              <span>Tracks</span>
              <ChevronUp className="w-3.5 h-3.5 text-neutral-500" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
