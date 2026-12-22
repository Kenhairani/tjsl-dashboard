<script setup>

defineProps({
  size: { type: Number, default: 380 },
});
</script>

<template>
  <svg
    :width="size"
    viewBox="0 0 420 320"
    xmlns="http://www.w3.org/2000/svg"
    role="img"
    aria-label="Ilustrasi program TJSL: listrik, masyarakat, fasilitas, dan lingkungan"
  >
    
    <ellipse cx="210" cy="278" rx="190" ry="26" fill="rgba(255,255,255,0.06)" />

    <circle cx="352" cy="46" r="26" fill="#FFD400" opacity="0.9" />
    <g stroke="#FFD400" stroke-width="3" stroke-linecap="round" opacity="0.55">
      <line x1="352" y1="4" x2="352" y2="14" />
      <line x1="392" y1="46" x2="382" y2="46" />
      <line x1="378" y1="20" x2="371" y2="27" />
      <line x1="378" y1="72" x2="371" y2="65" />
    </g>

    <g fill="none" stroke="#C1E8FF" stroke-width="2.5" opacity="0.85">
      <path d="M46 260 L58 150 L70 260" />
      <path d="M40 172 H76" />
      <path d="M44 200 H72" />
      <path d="M48 228 H68" />
      <path d="M58 150 L34 130 M58 150 L82 130" />
    </g>
    <g stroke="#FFD400" stroke-width="2" stroke-linecap="round" opacity="0.8">
      <path d="M58 150 Q90 165 110 150" fill="none" />
    </g>

    <g>
      <rect x="118" y="150" width="86" height="112" rx="4" fill="#0b3a70" />
      <rect x="118" y="150" width="86" height="14" fill="#124e8c" />
      <g fill="#C1E8FF" opacity="0.85">
        <rect x="130" y="176" width="14" height="14" rx="2" />
        <rect x="154" y="176" width="14" height="14" rx="2" />
        <rect x="178" y="176" width="14" height="14" rx="2" />
        <rect x="130" y="200" width="14" height="14" rx="2" />
        <rect x="154" y="200" width="14" height="14" rx="2" />
        <rect x="178" y="200" width="14" height="14" rx="2" />
        <rect x="130" y="224" width="14" height="14" rx="2" />
        <rect x="178" y="224" width="14" height="14" rx="2" />
      </g>
      <rect x="152" y="228" width="18" height="34" rx="2" fill="#FFD400" />
    </g>

    <g>
      <rect x="214" y="112" width="60" height="150" rx="4" fill="#124e8c" />
      <g fill="#dceafb" opacity="0.8">
        <rect x="224" y="128" width="12" height="12" rx="2" />
        <rect x="244" y="128" width="12" height="12" rx="2" />
        <rect x="224" y="150" width="12" height="12" rx="2" />
        <rect x="244" y="150" width="12" height="12" rx="2" />
        <rect x="224" y="172" width="12" height="12" rx="2" />
        <rect x="244" y="172" width="12" height="12" rx="2" />
        <rect x="224" y="194" width="12" height="12" rx="2" />
        <rect x="244" y="194" width="12" height="12" rx="2" />
      </g>
    </g>

    <g transform="translate(118,140)">
      <rect x="0" y="0" width="40" height="10" rx="1.5" fill="#052659" />
      <line x1="10" y1="0" x2="10" y2="10" stroke="#0b3a70" stroke-width="1" />
      <line x1="20" y1="0" x2="20" y2="10" stroke="#0b3a70" stroke-width="1" />
      <line x1="30" y1="0" x2="30" y2="10" stroke="#0b3a70" stroke-width="1" />
    </g>

    <g>
      <circle cx="300" cy="220" r="24" fill="#1a7f4a" opacity="0.9" />
      <circle cx="322" cy="234" r="18" fill="#1a7f4a" opacity="0.8" />
      <rect x="296" y="238" width="8" height="24" fill="#0b3a70" opacity="0.6" />
    </g>
    <g>
      <circle cx="360" cy="238" r="16" fill="#1a7f4a" opacity="0.85" />
      <rect x="357" y="250" width="6" height="16" fill="#0b3a70" opacity="0.6" />
    </g>

    <path d="M92 250 Q100 236 116 240 Q108 254 92 250 Z" fill="#e0a91a" opacity="0.85" />

    <g>
      
      <circle cx="70" cy="238" r="9" fill="#FFD400" />
      <path d="M56 268 Q70 246 84 268 Z" fill="#FFD400" />
      
      <circle cx="98" cy="244" r="8" fill="#dceafb" />
      <path d="M86 270 Q98 250 110 270 Z" fill="#dceafb" />
      
      <circle cx="118" cy="252" r="6" fill="#FFD400" opacity="0.85" />
      <path d="M110 270 Q118 256 126 270 Z" fill="#FFD400" opacity="0.85" />
    </g>

    <path
      d="M256 76 L242 100 H252 L246 122 L268 94 H256 Z"
      fill="#FFD400"
    />

    <line x1="20" y1="262" x2="400" y2="262" stroke="rgba(255,255,255,0.18)" stroke-width="2" />
  </svg>
</template>
