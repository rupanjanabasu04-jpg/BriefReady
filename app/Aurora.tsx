export default function Aurora() {
  return (
    <div aria-hidden="true" className="aurora">
      <svg viewBox="0 0 1440 960" preserveAspectRatio="none">
        <defs>
          <linearGradient id="polar" x1="0" x2="1" y1="0" y2="0">
            <stop stopColor="#293de9" />
            <stop offset=".23" stopColor="#3479ff" />
            <stop offset=".33" stopColor="#50efff" />
            <stop offset=".48" stopColor="#197aff" stopOpacity=".1" />
            <stop offset=".6" stopColor="#4542ff" stopOpacity=".2" />
            <stop offset=".85" stopColor="#9660ff" />
            <stop offset="1" stopColor="#4335fa" />
          </linearGradient>
          <linearGradient id="edge">
            <stop stopColor="#3384ff" stopOpacity="0" />
            <stop offset=".7" stopColor="#7a60ff" />
            <stop offset=".97" stopColor="#65e8ff" />
          </linearGradient>
          <filter id="haze" x="-50%" y="-100%" width="200%" height="300%">
            <feGaussianBlur stdDeviation="51" />
          </filter>
          <filter id="glow" x="-50%" y="-100%" width="200%" height="300%">
            <feGaussianBlur stdDeviation="13" />
          </filter>
          <filter id="silk" x="-50%" y="-100%" width="200%" height="300%">
            <feGaussianBlur stdDeviation="3" />
          </filter>
          <path
            id="stream"
            d="M-140 890 Q150 895 325 584 C520 245 765 720 1120 403 S1307 105 1600 86"
          />
          <path
            id="ribbon"
            d="M-160 784 C225 935 295 253 602 394 S1190 640 1323 316 Q1420 101 1600 17"
          />
          <path
            id="crest"
            d="M735 1020 Q945 770 1180 783 C1420 789 1355 561 1580 430"
          />
        </defs>
        <g fill="none" stroke="url(#polar)">
          <use
            href="#stream"
            strokeWidth="158"
            opacity=".45"
            filter="url(#haze)"
          />
          <use
            href="#stream"
            strokeWidth="38"
            opacity=".47"
            filter="url(#glow)"
          />
          <use
            href="#stream"
            strokeWidth="5"
            opacity=".46"
            filter="url(#silk)"
          />
          <use
            href="#ribbon"
            strokeWidth="74"
            opacity=".45"
            filter="url(#haze)"
          />
          <use
            href="#ribbon"
            strokeWidth="18"
            opacity=".35"
            filter="url(#glow)"
          />
          {Array.from({ length: 14 }, (_, i) => (
            <path
              key={i}
              opacity={0.19 - i * 0.011}
              strokeWidth="1.2"
              d={`M-160 784 C225 ${935 + i * 8} ${295 - i * 6} ${253 - i * 14} 602 394 S1190 ${640 + i * 13} 1323 ${316 - i * 3} Q1420 ${101 + i * 12} 1600 17`}
            />
          ))}
          <g stroke="url(#edge)">
            <use
              href="#crest"
              strokeWidth="85"
              opacity=".32"
              filter="url(#haze)"
            />
            <use
              href="#crest"
              strokeWidth="16"
              opacity=".27"
              filter="url(#glow)"
            />
          </g>
        </g>
      </svg>
    </div>
  );
}
