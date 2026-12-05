import React from 'react';
import {
  UtensilsCrossed,
  ShoppingCart,
  Car,
  Zap,
  HeartPulse,
  Gamepad2,
  ShoppingBag,
  GraduationCap,
  Briefcase,
  Store,
  Gift,
  TrendingUp,
  HelpCircle,
  Coffee,
  Smartphone,
  Plane,
  Home,
  Tag,
  ArrowLeftRight,
  LucideProps,
} from 'lucide-react';

interface CategoryIconProps extends LucideProps {
  name: string;
}

const iconMap: Record<string, React.ComponentType<LucideProps>> = {
  UtensilsCrossed,
  ShoppingCart,
  Car,
  Zap,
  HeartPulse,
  Gamepad2,
  ShoppingBag,
  GraduationCap,
  Briefcase,
  Store,
  Gift,
  TrendingUp,
  HelpCircle,
  Coffee,
  Smartphone,
  Plane,
  Home,
  Tag,
  ArrowLeftRight,
};

export const CategoryIcon: React.FC<CategoryIconProps> = ({ name, ...props }) => {
  const IconComponent = iconMap[name] || HelpCircle;
  return <IconComponent {...props} />;
};
