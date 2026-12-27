import React, { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

interface SplashAnimationOverlayProps {
  backgroundColor?: string;
  textColor?: string;
}

export const SplashAnimationOverlay: React.FC<SplashAnimationOverlayProps> = ({
  backgroundColor = '#FFFFFF',
  textColor = '#000000',
}) => {
  const [visible, setVisible] = useState(true);
  const [logoScale] = useState(() => new Animated.Value(0.72));
  const [logoOpacity] = useState(() => new Animated.Value(0));
  const [textOpacity] = useState(() => new Animated.Value(0));
  const [textTranslateY] = useState(() => new Animated.Value(12));
  const [progressAnim] = useState(() => new Animated.Value(0));
  const [containerOpacity] = useState(() => new Animated.Value(1));

  useEffect(() => {
    Animated.sequence([
      Animated.parallel([
        Animated.spring(logoScale, {
          toValue: 1,
          friction: 6,
          tension: 70,
          useNativeDriver: true,
        }),
        Animated.timing(logoOpacity, {
          toValue: 1,
          duration: 320,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]),
      Animated.parallel([
        Animated.timing(textOpacity, {
          toValue: 1,
          duration: 280,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(textTranslateY, {
          toValue: 0,
          duration: 280,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(progressAnim, {
          toValue: 1,
          duration: 550,
          easing: Easing.inOut(Easing.cubic),
          useNativeDriver: false,
        }),
      ]),
      Animated.delay(180),
      Animated.timing(containerOpacity, {
        toValue: 0,
        duration: 260,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start(() => {
      setVisible(false);
    });
  }, [containerOpacity, logoOpacity, logoScale, progressAnim, textOpacity, textTranslateY]);

  if (!visible) {
    return null;
  }

  const barWidth = progressAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0%', '100%'],
  });

  return (
    <Animated.View
      pointerEvents="auto"
      style={[
        styles.overlay,
        { backgroundColor, opacity: containerOpacity },
      ]}
    >
      <Animated.View
        style={[
          styles.logoWrap,
          {
            opacity: logoOpacity,
            transform: [{ scale: logoScale }],
          },
        ]}
      >
        <Svg width={108} height={108} viewBox="190 190 644 644">
          <Path
            d="M0 0 C4.85 0.01 9.71 0 14.56 -0 C24.03 -0.01 33.51 -0 42.99 0.02 C54.04 0.04 65.09 0.04 76.15 0.04 C95.87 0.03 115.6 0.05 135.32 0.08 C154.43 0.11 173.55 0.12 192.66 0.12 C194.43 0.12 194.43 0.12 196.23 0.12 C198 0.12 198 0.12 199.8 0.12 C221.61 0.12 243.41 0.13 265.22 0.15 C272.92 0.16 280.61 0.16 288.3 0.16 C297.68 0.16 307.06 0.17 316.44 0.19 C321.22 0.2 326 0.2 330.78 0.2 C335.16 0.2 339.54 0.21 343.92 0.22 C345.5 0.22 347.08 0.22 348.66 0.22 C383.98 0.15 415.28 12.17 441.04 36.49 C442.16 37.52 442.16 37.52 443.31 38.57 C463.35 57.55 477.48 86.96 478.38 114.63 C478.44 118.38 478.44 122.12 478.42 125.87 C478.43 127.57 478.43 129.28 478.44 130.98 C478.45 135.63 478.45 140.27 478.44 144.92 C478.44 149.94 478.45 154.97 478.46 159.99 C478.48 169.82 478.48 179.64 478.47 189.47 C478.47 197.46 478.47 205.45 478.48 213.44 C478.48 214.58 478.48 215.72 478.48 216.9 C478.48 219.21 478.48 221.53 478.48 223.84 C478.5 245.53 478.49 267.22 478.48 288.9 C478.47 308.72 478.48 328.54 478.51 348.36 C478.53 368.73 478.54 389.11 478.53 409.49 C478.53 420.92 478.53 432.35 478.55 443.77 C478.56 453.5 478.57 463.23 478.55 472.96 C478.54 477.92 478.54 482.87 478.55 487.83 C478.57 492.38 478.56 496.93 478.54 501.48 C478.54 503.11 478.54 504.75 478.55 506.38 C478.62 517.38 477.17 526.92 474.04 537.49 C473.85 538.15 473.66 538.8 473.46 539.48 C464.54 570.19 442.61 596.52 415.04 612.49 C395.89 622.96 375.62 627.98 353.87 627.87 C352.17 627.87 350.48 627.87 348.78 627.88 C344.16 627.89 339.54 627.88 334.92 627.87 C329.93 627.86 324.93 627.87 319.93 627.88 C310.16 627.89 300.39 627.88 290.61 627.87 C279.22 627.85 267.83 627.86 256.44 627.86 C236.12 627.86 215.79 627.85 195.47 627.83 C175.76 627.81 156.05 627.8 136.34 627.81 C114.86 627.82 93.38 627.82 71.9 627.8 C69.61 627.8 67.31 627.8 65.02 627.8 C63.9 627.8 62.77 627.8 61.61 627.8 C53.67 627.79 45.74 627.79 37.81 627.8 C28.14 627.8 18.47 627.79 8.79 627.78 C3.86 627.77 -1.07 627.77 -6 627.77 C-10.52 627.78 -15.04 627.77 -19.56 627.76 C-21.18 627.76 -22.81 627.76 -24.44 627.76 C-33.47 627.78 -42.09 627.34 -50.96 625.49 C-52.8 625.14 -52.8 625.14 -54.68 624.77 C-77.63 619.21 -96.19 606.6 -112.96 590.49 C-113.66 589.89 -114.35 589.28 -115.07 588.65 C-126.99 577.83 -134.9 562.19 -140.96 547.49 C-141.37 546.52 -141.78 545.54 -142.2 544.54 C-150.23 522.95 -149.55 500.07 -149.49 477.43 C-149.48 472.58 -149.49 467.73 -149.5 462.88 C-149.52 453.41 -149.52 443.94 -149.51 434.47 C-149.5 426.76 -149.5 419.06 -149.5 411.35 C-149.5 410.25 -149.5 409.15 -149.5 408.01 C-149.5 405.78 -149.5 403.54 -149.51 401.3 C-149.52 380.37 -149.5 359.45 -149.48 338.52 C-149.46 320.6 -149.47 302.68 -149.49 284.77 C-149.51 263.91 -149.52 243.05 -149.5 222.19 C-149.5 219.96 -149.5 217.73 -149.5 215.5 C-149.5 214.41 -149.5 213.31 -149.5 212.18 C-149.49 204.49 -149.5 196.81 -149.51 189.12 C-149.52 179.74 -149.52 170.36 -149.5 160.98 C-149.49 156.2 -149.48 151.43 -149.5 146.65 C-149.61 101.95 -149.61 101.95 -141.21 81.56 C-140.87 80.69 -140.53 79.83 -140.17 78.93 C-130.23 54.64 -112.42 33.2 -89.96 19.49 C-88.89 18.81 -87.82 18.13 -86.71 17.42 C-59.63 0.93 -30.81 -0.11 0 0 Z"
            fill="#000000"
            transform="translate(346.96480429172516,197.5064194202423)"
          />
          <Path
            d="M0 0 C3.49 2.85 6.77 5.85 10 9 C10.82 9.77 11.63 10.53 12.47 11.32 C16.91 15.58 20.29 19.47 23 25 C17.02 30.65 10.64 35.6 4.04 40.48 C-1.11 44.28 -6.02 48.27 -10.86 52.45 C-13 54 -13 54 -16 54 C-17.32 52.53 -17.32 52.53 -18.69 50.5 C-27.26 38.71 -39.31 30.34 -54 28 C-72.22 26.35 -85.93 28.93 -100.96 39.43 C-107.98 45.37 -112.63 52.32 -117.25 60.19 C-122.49 68.88 -128.07 76.6 -135 84 C-135.76 84.83 -136.52 85.65 -137.3 86.5 C-153.06 103.02 -173.19 111.7 -195 117 C-195.62 117.17 -196.24 117.35 -196.88 117.52 C-199.01 118 -200.86 118.12 -203.05 118.12 C-203.85 118.12 -204.64 118.12 -205.46 118.12 C-206.33 118.12 -207.19 118.12 -208.08 118.11 C-209.46 118.11 -209.46 118.11 -210.86 118.11 C-213.89 118.11 -216.92 118.11 -219.95 118.1 C-222.05 118.1 -224.16 118.09 -226.26 118.09 C-231.79 118.09 -237.32 118.08 -242.85 118.07 C-249.49 118.06 -256.12 118.05 -262.76 118.05 C-272.84 118.04 -282.92 118.02 -293 118 C-293 146.71 -293 175.42 -293 205 C-309.17 205 -325.34 205 -342 205 C-342 131.74 -342 58.48 -342 -17 C-325.83 -17 -309.66 -17 -293 -17 C-293 12.37 -293 41.74 -293 72 C-279.41 71.9 -265.82 71.79 -251.81 71.69 C-247.55 71.66 -243.28 71.64 -238.88 71.61 C-235.01 71.58 -235.01 71.58 -231.13 71.53 C-229.42 71.52 -227.72 71.51 -226.01 71.5 C-204.39 71.42 -187.14 67.42 -170.88 52.38 C-165.19 46.45 -161.14 39.18 -156.9 32.19 C-141.9 7.55 -119.58 -10.53 -91.38 -17.94 C-60.1 -25.38 -25.76 -19.34 0 0 Z"
            fill="#FCFCFC"
            transform="translate(671,418)"
          />
          <Path
            d="M0 0 C0.09 0.57 0.19 1.14 0.29 1.72 C3.7 21.74 8.4 40.61 25 54 C35.84 61.52 46.35 65.56 59.62 65.31 C60.96 65.32 60.96 65.32 62.32 65.32 C76.99 65.2 89.88 59.52 100.56 49.62 C103.79 46.15 106.91 42.59 110 39 C114.08 39.58 116.51 41.73 119.69 44.25 C120.84 45.15 121.98 46.06 123.13 46.96 C123.75 47.44 124.37 47.93 125 48.43 C128.66 51.3 132.36 54.12 136.06 56.94 C136.79 57.49 137.51 58.05 138.26 58.62 C141.5 61.09 144.73 63.57 148 66 C146.29 76.25 133.52 86.74 125.55 92.61 C101 109.91 72.5 116.89 42.65 112.07 C14.7 106.97 -10.35 92.56 -27 69 C-35.91 55.28 -35.91 55.28 -38 49 C-38.33 69.13 -38.66 89.26 -39 110 C-54.84 110 -70.68 110 -87 110 C-87 86.24 -87 62.48 -87 38 C-78.09 36.68 -69.18 35.36 -60 34 C-37.7 27.31 -19.9 17.55 -2.86 1.65 C-1 0 -1 0 0 0 Z"
            fill="#FCFCFC"
            transform="translate(546,513)"
          />
          <Path
            d="M0 0 C15.84 0 31.68 0 48 0 C49.47 37.37 49.47 37.37 39.26 49.49 C37.83 51.15 37.83 51.15 36.16 53.72 C29.91 62.87 19.51 69.7 9 73 C4.55 73.5 4.55 73.5 0 74 C0 49.58 0 25.16 0 0 Z"
            fill="#FDFDFC"
            transform="translate(459,401)"
          />
        </Svg>
      </Animated.View>

      <Animated.View
        style={[
          styles.textWrap,
          {
            opacity: textOpacity,
            transform: [{ translateY: textTranslateY }],
          },
        ]}
      >
        <Text style={[styles.title, { color: textColor }]}>HAPPY CREW</Text>
        <View style={styles.progressTrack}>
          <Animated.View
            style={[
              styles.progressFill,
              { backgroundColor: textColor, width: barWidth },
            ]}
          />
        </View>
      </Animated.View>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoWrap: {
    borderRadius: 24,
    overflow: 'hidden',
  },
  textWrap: {
    alignItems: 'center',
    marginTop: 18,
  },
  title: {
    fontSize: 18,
    fontWeight: '900',
    letterSpacing: 3,
  },
  progressTrack: {
    width: 110,
    height: 3,
    borderRadius: 2,
    backgroundColor: 'rgba(128,128,128,0.25)',
    overflow: 'hidden',
    marginTop: 14,
  },
  progressFill: {
    height: '100%',
    borderRadius: 2,
  },
});
