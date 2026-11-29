import Link from "next/link";

export default function Home() {
  return (
    <main className="stage landing-stage">
      <div className="ambient ambient-one" /><div className="ambient ambient-two" />
      <header className="topbar">
        <a className="wordmark" href="/">IPOD<span>REVIVAL</span></a>
        <div className="top-meta"><span className="live-dot" /> A LITTLE MUSIC MACHINE <span className="top-divider">/</span> EST. 2005
        </div>
      </header>
      <section className="landing-composition">
        <div className="landing-intro">
          <p className="eyebrow">A LITTLE MUSIC MACHINE</p>
          <h1>Music,<br /><em>reimagined.</em></h1>
          <p className="intro-copy">A tactile little return to the way music used to feel. Load your library, find a track, and get lost in it.</p>
          <div className="intro-foot"><span>01 / THE CLASSIC</span><span>MADE FOR THE WEB</span></div>
        </div>
        <div className="landing-visual">
          <img className="ipod-art" src="/ipod-classic.svg" alt="A silver iPod Classic with a monochrome screen and click wheel" />
          <Link className="ipod-enter" href="/player" aria-label="Press the iPod centre button to enter the music player" title="Enter iPod" />
          <p className="enter-hint"><span>PRESS THE CENTRE BUTTON</span> TO ENTER</p>
        </div>
      </section>
      <footer className="page-footer"><span>YOUR MUSIC. YOUR LITTLE WORLD.</span><span>PRESS PLAY. GET LOST.</span></footer>
    </main>
  );
}
