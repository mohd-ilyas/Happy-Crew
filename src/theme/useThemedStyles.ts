import { useMemo } from 'react';
import { StyleSheet, TextStyle, ViewStyle } from 'react-native';
import { ThemePalette, useTheme } from '../context/ThemeContext';

type StyleMap = Record<string, ViewStyle | TextStyle>;

const NEUTRAL_HEX = new Set([
  '#444444',
  '#555555',
  '#666666',
  '#777777',
  '#888888',
  '#999999',
  '#AAAAAA',
  '#BBBBBB',
  '#C7C1C1',
  '#CCCCCC',
  '#CFCFCF',
  '#DDDDDD',
  '#E5E5E5',
  '#EEEEEE',
  '#EFEFEF',
  '#F1F1F1',
  '#F2F2F2',
  '#F5F5F5',
  '#F7F7F7',
  '#FAFAFA',
]);

function expandHexColor(value: unknown): string {
  if (typeof value !== 'string') return '';
  const trimmed = value.trim().toUpperCase();
  if (trimmed === 'BLACK') return '#000000';
  if (trimmed === 'WHITE') return '#FFFFFF';
  const shortMatch = /^#([0-9A-F]{3})$/.exec(trimmed);
  if (shortMatch) {
    const [r, g, b] = shortMatch[1].split('');
    return `#${r}${r}${g}${g}${b}${b}`;
  }
  return trimmed;
}

function themedColor(property: string, value: unknown, palette: ThemePalette): unknown {
  const color = expandHexColor(value);
  const isDarkInk = color === '#000000' || color === '#111111';
  const isWhite = color === '#FFFFFF';
  const isNeutral = /^#[0-9A-F]{6}$/.test(color) && NEUTRAL_HEX.has(color);

  if (property === 'backgroundColor') {
    if (isDarkInk) return palette.inverseBackground;
    if (isWhite) return palette.surface;
    if (isNeutral) return palette.subtleSurface;
  }

  if (property === 'color' || property === 'textDecorationColor') {
    if (isDarkInk) return palette.text;
    if (isWhite) return palette.inverseText;
    if (isNeutral) return palette.mutedText;
  }

  if (property.toLowerCase().includes('border') && property.toLowerCase().includes('color')) {
    if (isDarkInk || isWhite || isNeutral) return palette.border;
  }

  if (property === 'shadowColor' && (isDarkInk || isWhite)) {
    return palette.text;
  }

  return value;
}

export function useThemedStyles<T extends StyleMap>(baseStyles: T): T {
  const { palette } = useTheme();

  return useMemo(() => {
    const themed = Object.fromEntries(
      Object.entries(baseStyles).map(([name, style]) => {
        const flattened = StyleSheet.flatten(style) ?? {};
        const nextStyle = Object.fromEntries(
          Object.entries(flattened).map(([property, value]) => [
            property,
            themedColor(property, value, palette),
          ]),
        );
        return [name, nextStyle];
      }),
    );

    return StyleSheet.create(themed) as T;
  }, [baseStyles, palette]);
}
