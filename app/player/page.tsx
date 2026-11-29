"use client";

import { ChangeEvent, KeyboardEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";

type Track = { id: string; title: string; artist: string; album: string; duration: number; blob?: Blob; fileName: string };
type Screen = "menu" | "songs" | "artists" | "albums" | "playlists" | "sources" | "now-playing" | "settings";

const DB_NAME = "ipod-revival-library";
const STORE_NAME = "tracks";
const openLibrary = () => new Promise<IDBDatabase>((resolve, reject) => {
  if (typeof indexedDB === "undefined") return reject(new Error("IndexedDB unavailable"));
  const request = indexedDB.open(DB_NAME, 1);
  request.onupgradeneeded = () => { if (!request.result.objectStoreNames.contains(STORE_NAME)) request.result.createObjectStore(STORE_NAME, { keyPath: "id" }); };
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(request.error);
});
const readTracks = async (): Promise<Track[]> => {
  const db = await openLibrary();
  return new Promise((resolve, reject) => {
    const request = db.transaction(STORE_NAME, "readonly").objectStore(STORE_NAME).getAll();
    request.onsuccess = () => resolve(request.result as Track[]);
    request.onerror = () => reject(request.error);
  });
};
const writeTracks = async (tracks: Track[]) => {
  const db = await openLibrary();
  return new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    tracks.forEach(track => tx.objectStore(STORE_NAME).put(track));
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
};
const formatTime = (value: number) => {
  if (!Number.isFinite(value)) return "0:00";
  const seconds = Math.max(0, Math.floor(value));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
};
const menus: { label: string; screen: Screen }[] = [
  { label: "Music", screen: "songs" }, { label: "Now Playing", screen: "now-playing" },
  { label: "Playlists", screen: "playlists" }, { label: "Artists", screen: "artists" },
  { label: "Albums", screen: "albums" }, { label: "Sources", screen: "sources" },
  { label: "Settings", screen: "settings" },
];


function ControlIcon({name}:{name:"previous"|"next"|"play"|"pause"}) {
  const common = { fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  return <svg viewBox="0 0 24 24" width="19" height="19" aria-hidden="true" focusable="false">
    {name === "previous" && <path {...common} d="M5 5v14M19 6 8 12l11 6V6Z" />}
    {name === "next" && <path {...common} d="M19 5v14M5 6l11 6-11 6V6Z" />}
    {name === "play" && <path {...common} d="m8 5 11 7-11 7V5Z" />}
    {name === "pause" && <path {...common} d="M8 5v14M16 5v14" />}
  </svg>;
}

export default function Home() {
  const audioRef = useRef<HTMLAudioElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const folderRef = useRef<HTMLInputElement>(null);
  const [tracks, setTracks] = useState<Track[]>([]);
  const [screen, setScreen] = useState<Screen>("menu");
  const [selected, setSelected] = useState(0);
  const [currentId, setCurrentId] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const [duration, setDuration] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [volume, setVolume] = useState(0.82);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("READY");
  const [shuffle, setShuffle] = useState(false);
  const [repeat, setRepeat] = useState(false);
  const [wheelAngle, setWheelAngle] = useState(0);
  const [error, setError] = useState("");

  const currentTrack = tracks.find(track => track.id === currentId) ?? null;
  const visibleTracks = useMemo(() => tracks.filter(track => `${track.title} ${track.artist} ${track.album}`.toLowerCase().includes(query.toLowerCase())), [tracks, query]);

  useEffect(() => {
    readTracks().then(setTracks).catch(() => setError("Local library storage is unavailable in this browser."));
  }, []);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.volume = volume;
  }, [volume]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !currentTrack?.blob) return;
    const url = URL.createObjectURL(currentTrack.blob);
    audio.src = url;
    audio.load();
    if (playing) audio.play().catch(() => { setPlaying(false); setStatus("TAP TO PLAY"); });
    return () => URL.revokeObjectURL(url);
  }, [currentId, currentTrack?.blob]);

  useEffect(() => {
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.target instanceof HTMLInputElement) return;
      if (event.key === "ArrowDown") { event.preventDefault(); rotate(1); }
      if (event.key === "ArrowUp") { event.preventDefault(); rotate(-1); }
      if (event.key === "Enter") { event.preventDefault(); selectAction(); }
      if (event.key === "Escape" || event.key === "Backspace") { event.preventDefault(); goBack(); }
      if (event.code === "Space") { event.preventDefault(); togglePlayback(); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const playTrack = useCallback(async (track: Track) => {
    if (!track.blob) return;
    setCurrentId(track.id); setScreen("now-playing"); setStatus("PLAYING"); setPlaying(true);
    if (currentId === track.id && audioRef.current) {
      try { await audioRef.current.play(); } catch { setPlaying(false); }
    }
  }, [currentId]);

  const togglePlayback = useCallback(async () => {
    const audio = audioRef.current;
    if (!audio || !currentTrack) { setScreen("sources"); setStatus("ADD MUSIC FIRST"); return; }
    if (audio.paused) {
      try { await audio.play(); setPlaying(true); setStatus("PLAYING"); }
      catch { setStatus("TAP TO PLAY"); }
    } else { audio.pause(); setPlaying(false); setStatus("PAUSED"); }
  }, [currentTrack]);

  const stepTrack = useCallback((direction: number) => {
    if (!tracks.length) { setScreen("sources"); setStatus("ADD MUSIC FIRST"); return; }
    const index = Math.max(0, tracks.findIndex(track => track.id === currentId));
    const next = shuffle ? Math.floor(Math.random() * tracks.length) : (index + direction + tracks.length) % tracks.length;
    void playTrack(tracks[next]);
  }, [tracks, currentId, shuffle, playTrack]);

  const handleFiles = async (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []).filter(file => file.type.startsWith("audio/") || /\.(mp3|flac|wav|m4a|aac|ogg|opus)$/i.test(file.name));
    if (!files.length) return;
    const added: Track[] = files.map(file => ({ id: `${file.name}-${file.size}-${file.lastModified}`, title: file.name.replace(/\.[^.]+$/, ""), artist: "Unknown Artist", album: "Imported", duration: 0, blob: file, fileName: file.name }));
    try {
      await writeTracks(added);
      setTracks(previous => [...previous.filter(track => !added.some(item => item.id === track.id)), ...added]);
      setStatus(`${added.length} TRACK${added.length === 1 ? "" : "S"} ADDED`);
      setScreen("songs"); setSelected(0);
    } catch { setError("Could not save these files. Check available browser storage."); }
    event.target.value = "";
  };

  const goBack = () => { setScreen("menu"); setSelected(0); setQuery(""); };
  const rotate = (direction: number) => {
    const max = screen === "menu" ? menus.length : screen === "songs" ? Math.max(1, visibleTracks.length) : 4;
    setSelected(value => (value + direction + max) % max);
    setWheelAngle(value => value + direction * 28);
  };
  const selectAction = () => {
    if (screen === "menu") { setScreen(menus[selected].screen); setSelected(0); return; }
    if (screen === "songs" && visibleTracks[selected]) { void playTrack(visibleTracks[selected]); return; }
    if (screen === "sources" && selected === 0) { fileRef.current?.click(); return; }
    if (screen === "settings" && selected === 0) setShuffle(value => !value);
    if (screen === "settings" && selected === 1) setRepeat(value => !value);
  };
  const wheelPointer = (event: React.PointerEvent<HTMLDivElement>) => {
    if ((event.target as HTMLElement).closest("button")) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const x = event.clientX - (rect.left + rect.width / 2);
    const y = event.clientY - (rect.top + rect.height / 2);
    const angle = Math.atan2(y, x);
    if (Math.abs(x) > Math.abs(y)) {
      if (x > rect.width * 0.25) { stepTrack(1); return; }
      if (x < -rect.width * 0.25) { stepTrack(-1); return; }
    }
    rotate(y > 0 ? 1 : -1);
    setWheelAngle(angle * 180 / Math.PI);
  };

  return (
    <main className="player-stage">
      <section className="player-viewport">
        <div className="device-wrap player-device-wrap">
          <div className="device-shadow" />
          <div className="device player-device">
            <div className="device-top"><span className="device-mark">iPod</span><span className="device-gen">CLASSIC · DIGITAL MUSIC PLAYER</span></div>
            <div className="screen-frame"><div className="screen-glass">
              <div className="screen-status"><span>{currentTrack ? "NOW PLAYING" : "iPod"} </span><span className="battery"><i /></span></div>
              {screen === "menu" && <div className="screen-menu"><div className="screen-heading">iPod</div>{menus.map((item, index) => <button key={item.label} className={selected === index ? "menu-row active" : "menu-row"} onClick={() => { setSelected(index); setScreen(item.screen); setSelected(0); }}>{item.label}<span>›</span></button>)}</div>}
              {screen === "songs" && <div className="screen-content"><div className="screen-heading"><span>Songs <small>{tracks.length}</small></span><button className="heading-action" onClick={() => fileRef.current?.click()}>ADD MUSIC</button></div><input className="screen-search" value={query} onChange={event => { setQuery(event.target.value); setSelected(0); }} placeholder="Search library..." />{visibleTracks.length ? <div className="track-list">{visibleTracks.map((track, index) => <button key={track.id} className={selected === index ? "track-row active" : "track-row"} onClick={() => { setSelected(index); void playTrack(track); }}><span className="track-index">{String(index + 1).padStart(2, "0")}</span><span className="track-label"><b>{track.title}</b><small>{track.artist}</small></span><span className="track-arrow">›</span></button>)}</div> : <div className="empty-state"><div className="empty-record" aria-hidden="true" /><b>Your library is waiting.</b><small>Add music stored on your device to start listening.</small><button className="mini-action" onClick={() => fileRef.current?.click()}>CHOOSE AUDIO FILES</button><button className="mini-action secondary-action" onClick={() => folderRef.current?.click()}>IMPORT A FOLDER</button></div>}</div>}
              {screen === "now-playing" && <div className="now-playing"><div className="album-art" aria-label="Abstract album artwork"><div className="art-disc"><span /></div><div className="art-label">SIDE A <small>IPOD REVIVAL</small></div></div><div className="now-track"><b>{currentTrack?.title ?? "Nothing playing"}</b><small>{currentTrack?.artist ?? "Choose a song from your library"}</small></div><div className="progress"><div className="progress-line"><i style={{ width: `${duration ? currentTime / duration * 100 : 0}%` }} /></div><div><span>{formatTime(currentTime)}</span><span>{formatTime(duration)}</span></div></div><div className="transport"><button onClick={() => stepTrack(-1)} aria-label="Previous track" title="Previous track"><ControlIcon name="previous" /></button><button className="play-button" onClick={() => void togglePlayback()} aria-label={playing ? "Pause" : "Play"} title={playing ? "Pause" : "Play"}><ControlIcon name={playing ? "pause" : "play"} /></button><button onClick={() => stepTrack(1)} aria-label="Next track" title="Next track"><ControlIcon name="next" /></button></div></div>}
              {screen === "sources" && <div className="screen-content"><div className="screen-heading">Add Music</div><button className="source-row active" onClick={() => fileRef.current?.click()}><span className="source-icon source-plus" aria-hidden="true">+</span><span><b>Choose audio files</b><small>Select multiple songs from your device</small></span><span className="source-chevron" aria-hidden="true">›</span></button><button className="source-row" onClick={() => folderRef.current?.click()}><span className="source-icon source-folder" aria-hidden="true">FOLDER</span><span><b>Import a music folder</b><small>Add supported audio files from a folder</small></span><span className="source-chevron" aria-hidden="true">›</span></button><div className="library-summary"><b>{tracks.length} TRACKS IN THIS LIBRARY</b><small>Stored privately in this browser on this device.</small></div><p className="source-note">Online streaming providers are not connected yet. They will be added only when playback works reliably and complies with each service rules.</p></div>}
              {screen === "playlists" && <div className="screen-content"><div className="screen-heading">Playlists</div><div className="empty-state compact"><span>▤</span><b>No playlists yet</b><small>Playlist creation is next in the library layer.</small></div></div>}
              {screen === "artists" && <div className="screen-content"><div className="screen-heading">Artists</div>{Array.from(new Set(tracks.map(track => track.artist))).map((artist, index) => <div className="simple-row" key={artist}>{artist}<small>{tracks.filter(track => track.artist === artist).length} TRACKS</small></div>)}{!tracks.length && <div className="empty-state compact"><b>No artists yet</b><small>Import tracks to build your library.</small></div>}</div>}
              {screen === "albums" && <div className="screen-content"><div className="screen-heading">Albums</div>{Array.from(new Set(tracks.map(track => track.album))).map(album => <div className="simple-row" key={album}>{album}<small>{tracks.filter(track => track.album === album).length} TRACKS</small></div>)}{!tracks.length && <div className="empty-state compact"><b>No albums yet</b><small>Import tracks to build your library.</small></div>}</div>}
              {screen === "settings" && <div className="screen-content"><div className="screen-heading">Settings</div><button className="setting-row" onClick={() => setShuffle(value => !value)}>Shuffle <b>{shuffle ? "ON" : "OFF"}</b></button><button className="setting-row" onClick={() => setRepeat(value => !value)}>Repeat <b>{repeat ? "ON" : "OFF"}</b></button><label className="volume-setting">Volume <input type="range" min="0" max="1" step=".01" value={volume} onChange={event => setVolume(Number(event.target.value))} /></label><p className="source-note">Library data is stored in this browser. It does not sync to other devices.</p></div>}
              <div className="screen-footer"><button onClick={goBack}>MENU</button><span>{status}</span></div>
            </div></div>
            <div className="wheel-zone"><div className="click-wheel" onPointerUp={wheelPointer} role="group" aria-label="Click wheel controls"><span className="wheel-label wheel-menu" onClick={goBack}>MENU</span><button className="wheel-label wheel-prev" onClick={() => stepTrack(-1)} aria-label="Previous track">PREV</button><button className="wheel-label wheel-next" onClick={() => stepTrack(1)} aria-label="Next track">NEXT</button><button className="wheel-label wheel-play" onClick={() => void togglePlayback()} aria-label={playing ? "Pause" : "Play"}>{playing ? "PAUSE" : "PLAY"}</button><button className="wheel-center" onClick={selectAction} aria-label="Select"><span /></button><div className="wheel-glint" style={{ transform: `rotate(${wheelAngle}deg)` }} /></div></div>
            <div className="device-bottom"><span>Designed for the joy of listening.</span><span className="device-brand">IPOD REVIVAL</span></div>
          </div>
        </div>
      </section>
      <input ref={fileRef} className="visually-hidden" type="file" accept="audio/*,.flac,.mp3,.wav,.m4a,.aac,.ogg,.opus" multiple onChange={handleFiles} />
      <input ref={element => { if (element) { element.setAttribute("webkitdirectory", ""); folderRef.current = element; } else { folderRef.current = null; } }} className="visually-hidden" type="file" accept="audio/*,.flac,.mp3,.wav,.m4a,.aac,.ogg,.opus" multiple onChange={handleFiles} />
      <audio ref={audioRef} preload="metadata" onTimeUpdate={event => setCurrentTime(event.currentTarget.currentTime)} onLoadedMetadata={event => setDuration(event.currentTarget.duration || 0)} onEnded={() => { if (repeat) { if (audioRef.current) { audioRef.current.currentTime = 0; void audioRef.current.play(); } } else stepTrack(1); }} onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} />
      {error && <div className="toast" role="status">{error}<button onClick={() => setError("")}>×</button></div>}
    </main>
  );
}
