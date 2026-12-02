export function ElephantMascot({ joyful = false }: { joyful?: boolean }) {
  return <svg className={`elephant-mascot ${joyful ? "joyful" : ""}`} viewBox="0 0 240 200" aria-hidden="true" focusable="false">
    <ellipse className="elephant-shadow" cx="121" cy="183" rx="67" ry="8" />
    <g className="elephant-body">
      <path className="elephant-outline elephant-sage" d="M170 118q31 7 27 30" fill="none" strokeWidth="7" strokeLinecap="round" />
      <ellipse className="elephant-gray elephant-outline" cx="128" cy="130" rx="56" ry="45" strokeWidth="3" />
      <rect className="elephant-gray elephant-outline" x="79" y="139" width="27" height="40" rx="12" strokeWidth="3" />
      <rect className="elephant-gray elephant-outline" x="143" y="139" width="27" height="40" rx="12" strokeWidth="3" />
      <path className="elephant-detail" d="M84 172h17M149 172h16" fill="none" strokeWidth="3" strokeLinecap="round" />
      <g className="elephant-ear elephant-ear-left"><path className="elephant-sage elephant-outline" d="M86 69C36 26 16 66 31 107s51 38 68 4Z" strokeWidth="3" /><path className="elephant-ear-inner" d="M78 78C42 51 35 70 43 97s26 25 36 13Z" /></g>
      <g className="elephant-ear elephant-ear-right"><path className="elephant-sage elephant-outline" d="M153 69c50-43 70-3 55 38s-51 38-68 4Z" strokeWidth="3" /><path className="elephant-ear-inner" d="M162 78c36-27 43-8 35 19s-26 25-36 13Z" /></g>
      <path className="elephant-gray elephant-outline" d="M65 91C64 39 167 35 177 86c5 35-17 62-56 63S67 126 65 91Z" strokeWidth="3" />
      <path className="elephant-sage" d="M104 48q14-19 32 1-10-6-16 1-4-5-16-2Z" />
      <ellipse className="elephant-blush" cx="82" cy="109" rx="12" ry="7" />
      <ellipse className="elephant-blush" cx="161" cy="109" rx="12" ry="7" />
      <path className="elephant-face" d="M87 90q5-7 10 0M145 90q5-7 10 0" fill="none" strokeWidth="4" strokeLinecap="round" />
      <path className="elephant-face" d="M106 115q14 12 28-1" fill="none" strokeWidth="3" strokeLinecap="round" />
      <g className="elephant-trunk"><path className="elephant-gray elephant-outline" d="M111 103c-2 20-2 53 17 59 23 7 39-10 29-23-5-7-14-4-14 3s-5 7-8 2c-5-9-3-27-3-40" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" /><path className="elephant-detail" d="M114 124l17 1m-14 13 15 1" fill="none" strokeWidth="2.5" strokeLinecap="round" /></g>
      <path className="elephant-sage" d="M114 155c-12-14-28 1 5 20 31-27 12-35 2-20Z" transform="translate(-9 -5) scale(.45) translate(140 176)" />
    </g>
  </svg>;
}

export function WelcomeOverlay({ name, firstTime }: { name: string; firstTime: boolean }) {
  return <div className="elephant-welcome-overlay" role="status" aria-live="polite" aria-atomic="true">
    <div className="elephant-welcome-content">
      <ElephantMascot joyful={firstTime} />
      <div className="elephant-speech-bubble">
        {firstTime ? `Welcome to Velmore, ${name}! I'm your wellness buddy — I've locked in your meals & meds!` : `Hi ${name}! Welcome back — let's protect your energy today.`}
      </div>
    </div>
  </div>;
}