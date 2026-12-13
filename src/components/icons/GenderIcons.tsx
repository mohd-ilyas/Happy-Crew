import React from 'react';
import { Image } from 'react-native';

interface GenderIconProps {
  size?: number;
  color?: string;
}

export const MaleIcon: React.FC<GenderIconProps> = ({
  size = 64,
  color = '#000000',
}) => (
  <Image
    source={require('../../assets/icons/gender-male.png')}
    style={{ width: size, height: size, tintColor: color }}
    resizeMode="contain"
    accessibilityLabel="Male"
  />
);

export const FemaleIcon: React.FC<GenderIconProps> = ({
  size = 64,
  color = '#000000',
}) => (
  <Image
    source={require('../../assets/icons/gender-female.png')}
    style={{ width: size, height: size, tintColor: color }}
    resizeMode="contain"
    accessibilityLabel="Female"
  />
);

interface GenderIconResolvedProps extends GenderIconProps {
  gender: string | null | undefined;
}

export const GenderIcon: React.FC<GenderIconResolvedProps> = ({ gender, ...props }) => {
  const normalizedGender = gender?.toLowerCase();

  if (normalizedGender === 'male' || normalizedGender === 'he' || normalizedGender === 'm') {
    return <MaleIcon {...props} />;
  }

  if (normalizedGender === 'female' || normalizedGender === 'she' || normalizedGender === 'f') {
    return <FemaleIcon {...props} />;
  }

  return null;
};
