function ridge(points: number[], noise: number, seed: number) {
  let path = "M0 200";
  for (let i = 0; i <= 1000; i++) {
    const x = (i * (points.length - 1)) / 1000;
    const j = Math.floor(x);
    const y = points[j] + ((points[j + 1] ?? points[j]) - points[j]) * (x - j);
    path +=
      " L" +
      i +
      " " +
      Math.round(
        y +
          noise *
            (Math.sin(i * 0.09 + seed) * 2 +
              Math.sin(i * 0.21) +
              Math.sin(i * 0.5 + seed) +
              Math.sin(i * 2.7)),
      );
  }
  return path + " V200Z";
}
export default function Cover() {
  return (
    <div className="cover" aria-hidden="true">
      <svg viewBox="0 0 1000 200" preserveAspectRatio="none">
        <defs>
          <linearGradient id="sky" x2="0" y2="1">
            <stop stopColor="#f6dcc6" />
            <stop offset=".63" stopColor="#ffe7c4" />
            <stop offset="1" stopColor="#edaf87" />
          </linearGradient>
          <filter id="grain">
            <feTurbulence
              type="fractalNoise"
              baseFrequency=".65"
              numOctaves="3"
              stitchTiles="stitch"
            />
          </filter>
        </defs>
        <path fill="url(#sky)" d="M0 0H1000V200H0Z" />
        <circle cx="693" cy="82" r="45" fill="#ff9056" />
        <path
          fill="#edb38e"
          d={ridge(
            [70, 80, 85, 51, 73, 105, 75, 96, 98, 117, 92, 102, 77, 66, 92],
            1.2,
            0,
          )}
        />
        <path
          fill="#d99577"
          d={ridge(
            [48, 73, 97, 85, 110, 106, 125, 114, 128, 123, 108, 84, 105, 66],
            1,
            3,
          )}
        />
        <path fill="#ffe1b5" d="M0 130H1000V200H0Z" />
        {Array.from({ length: 45 }, (_, i) => (
          <path
            key={i}
            stroke={i % 3 ? "#fff4d2" : "#e89b71"}
            d={
              "M" +
              (605 + 85 * Math.sin(i * 17)) +
              " " +
              (132 + i * 1.5) +
              "h" +
              (25 + (i % 5) * 14)
            }
          />
        ))}
        <path
          fill="#878c7f"
          d={ridge(
            [
              60, 90, 98, 126, 130, 143, 147, 213, 231, 215, 170, 135, 126, 95,
              85, 56,
            ],
            0.75,
            5,
          )}
        />
        <path
          fill="#466866"
          d={ridge(
            [85, 104, 132, 155, 166, 172, 211, 226, 213, 194, 160, 132, 96],
            0.8,
            6,
          )}
        />
        <path
          fill="#244744"
          d={ridge([110, 141, 175, 188, 225, 280, 242, 231, 183, 144], 0.8, 3)}
        />
        {Array.from({ length: 132 }, (_, i) => {
          const x = i % 2 ? i * 1.65 : 1000 - i * 1.25;
          const h =
            (32 + 24 * Math.sin(i * 7) + 12 * Math.cos(i * 3)) * (1 - i / 155);
          return (
            <path
              key={i}
              fill="#244744"
              transform={
                "translate(" +
                x +
                " " +
                ((i % 2 ? 115 : 148) + i * 0.56) +
                ") scale(" +
                h / 60 +
                ")"
              }
              d="M0 -60L-5 -37L-2 -39L-8 -22L-4 -24L-11 -7L-6 -10L-13 7H13L6 -10L11 -7L4 -24L8 -22L2 -39L5 -37Z"
            />
          );
        })}
        <g stroke="#523e34" fill="none" strokeWidth="1.6">
          <path d="M485 54q8 0 11 6q3 -8 12 -10M521 40q5 0 8 4q2 -5 8 -6M536 62q4 0 6 3q2 -4 6 -5" />
        </g>
        <path
          filter="url(#grain)"
          opacity=".27"
          d="M0 0H1000V200H0Z"
          style={{ mixBlendMode: "multiply" }}
        />
      </svg>
    </div>
  );
}
