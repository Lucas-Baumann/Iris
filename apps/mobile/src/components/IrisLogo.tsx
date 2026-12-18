import React from 'react';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

interface IrisLogoProps {
  size?: number;
}

/**
 * Símbolo Oficial do Íris (I1 · Arco + Ponto Orbital)
 * Extraído diretamente de Olimpo/assets/brand/iris-mark-dark.svg
 */
export function IrisLogo({ size = 64 }: IrisLogoProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 64 64" fill="none">
      <Rect width="64" height="64" rx="16" fill="#0B0D12" />
      <Rect
        x="0.75"
        y="0.75"
        width="62.5"
        height="62.5"
        rx="15.25"
        stroke="#232938"
        strokeWidth="1.5"
      />
      <Path
        d="M12 44C12 30.7 21 20 32 20C43 20 52 30.7 52 44"
        stroke="#F8FAFC"
        strokeWidth="4.5"
        strokeLinecap="round"
      />
      <Path
        d="M21 44C21 35.7 25.9 29 32 29C38.1 29 43 35.7 43 44"
        stroke="#0EA5E9"
        strokeWidth="4.5"
        strokeLinecap="round"
      />
      <Circle cx="32" cy="44" r="4.5" fill="#38BDF8" />
      <Circle cx="47" cy="21" r="3.2" fill="#38BDF8" />
    </Svg>
  );
}
