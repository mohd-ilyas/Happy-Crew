import { useMemo } from 'react';
import { StyleSheet, TextStyle, ViewStyle } from 'react-native';
import { ThemePalette, useTheme } from '../context/ThemeContext';

type StyleMap = Record<string, ViewStyle | TextStyle>;

const normalized = (value: unknown) =>
  typeof value === 'string' ? value.toUpperCase() : '';

function themedColor(property: string, value: unknown, palette: ThemePalette): unknown {
  const color = normalized(value);
  const isDarkInk = color === '#000000' || color === '#111111';
  const isWhite = color === '#FFFFFF';
  const isNeutral = /^#(?:[0-9A-F]{6})$/.test(color) &&
    new Set(['#444444', '#555555', '#666666', '#777777', '#888888', '#999999', '#AAAAAA', '#BBBBBB', '#CCCCCC', '#DDDDDD', '#E5E5E5', '#EEEEEE', '#F1F1F1', '#F2F2F2', '#F5F5F5']).has(color);

  if (property === 'backgroundColor') {
    if (isDarkInk) return palette.inverseBackground;
    if (isWhite) return palette.surface;
    if (isNeutral) return palette.subtleSurface;
  }

  if (property === 'color') {
    if (isDarkInk) return palette.text;
    if (isWhite) return palette.inverseText;
    if (isNeutral) return palette.mutedText;
  }

  if (property.toLowerCase().includes('border') && property.toLowerCase().includes('color')) {
    if (isDarkInk || isWhite || isNeutral) return palette.border;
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