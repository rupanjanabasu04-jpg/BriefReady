export default function Aurora() {
  return (
    <div className="aurora" aria-hidden="true">
      <svg
        aria-hidden="true"
        className="waves"
        viewBox="0 0 1440 760"
        preserveAspectRatio="none"
      >
        {["#86b29d", "#83b4d5"].map((color, layer) => (
          <g key={color} fill="none" stroke={color} strokeWidth=".9">
            {Array.from({ length: 44 }, (_, i) => (
              <path
                key={i}
                d={
                  layer
                    ? `M-80 ${680 + i * 3} C420 ${280 + i * 14} 850 ${1060 - i * 18} 1540 ${182 + i * 7}`
                    : `M-80 ${280 + i * 7} C350 ${710 - i * 8} 720 ${900 - i * 11} 1540 ${380 + i * 10}`
                }
              />
            ))}
          </g>
        ))}
      </svg>
    </div>
  );
}
