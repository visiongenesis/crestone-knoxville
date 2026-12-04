// Camera-perspective alignment only. Original, unmodified photos remain linked.
(() => {
  const matrices = [
    [1.4461765056,-0.7597628865,0.4592280906,1.0449089973,1.0735226505,-0.6924971773,0.7600595967,-0.2072331556],
    [2.5220518341,1.8137509050,-1.0617496407,-0.5214599253,2.4173668858,-0.2196557931,0.9635740653,0.90971899999]
  ];
  document.querySelectorAll('.repair-pair figure>a').forEach((frame, i) => {
    const img = frame.querySelector('img');
    const [a0,b0,c0,d0,e0,f0,g,h] = matrices[i];
    // Shared crop excludes uncovered edges after perspective alignment.
    const a=(a0-.14*g)/.63, b=(b0-.14*h)/.63, c=(c0-.14)/.63;
    const d=(d0-.10*g)/.63, e=(e0-.10*h)/.63, f=(f0-.10)/.63;
    const align = () => {
      const w = frame.clientWidth;
      if (!w) return;
      img.style.transform = `matrix3d(${a},${d},0,${g/w},${b},${e},0,${h/w},0,0,1,0,${c*w},${f*w},0,1)`;
    };
    new ResizeObserver(align).observe(frame);
    align();
  });
})();
