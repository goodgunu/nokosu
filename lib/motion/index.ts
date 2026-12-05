// 共通モーション。使い方は README.md を見てください。
// CSS（motion.css）は app/layout.tsx で 1 回だけ読み込んでいます。
export {
  MOTION_DURATION,
  MOTION_EASING,
  MOTION_STAGGER,
  MOTION_DISTANCE,
  MOTION_SHEET_DISTANCE,
  MOTION_SCALE,
  MOTION_IN_VIEW,
  MOTION_VARS,
  staggerDelay,
} from "./tokens";
export { prefersReducedMotion, useReducedMotion } from "./reduced-motion";
export { useInView, useReveal, observeInView, type UseInViewOptions, type UseRevealOptions, type RevealVariant } from "./use-in-view";
export { Reveal, Stagger, type RevealProps, type StaggerProps } from "./reveal";
export { Presence, usePresence, type PresenceProps, type PresenceVariant, type PresenceState, type UsePresenceOptions } from "./presence";
export { StepDots, type StepDotsProps } from "./step-dots";
export { useMergedRef, assignRef } from "./merge-refs";
export { Spinner } from "./spinner";
export { NAV_FORWARD, NAV_BACK, vtName, vtStyle, staggerStyle, motionDelayStyle } from "./shared";
export { Collapse, useCollapse } from "./collapse";
export { usePop } from "./pop";
export {
  supportsViewTransitions,
  startViewTransition,
  navigateWithTransition,
  SharedElement,
  useViewTransition,
} from "./view-transition";
export { MotionBoot } from "./motion-boot";
export { MotionReady } from "./motion-ready";
export { useFlipList } from "./flip";
export { useCountUp, AnimatedPrice, type UseCountUpOptions, type AnimatedPriceProps } from "./price";
export { useLineDraw, type UseLineDrawOptions } from "./line-draw";
export { CheckMark, type CheckMarkProps } from "./feedback";
export { NavProgress } from "./nav-progress";
export { ToastHost, showToast } from "./toast";
export { PageTransition } from "./page-transition";
// 第3弾・共通部品（あられ）
export {
  useSwipeGallery,
  resolveSwipe,
  dampEdge,
  clampIndex,
  SWIPE_THRESHOLD,
  type UseSwipeGalleryOptions,
  type UseSwipeGallery,
} from "./gallery";
export { SlideTabs, useTabDirection, tabDirection, nextTabIndex, indicatorTransform, type SlideTab, type SlideTabsProps } from "./tabs";
export {
  useChartTooltip,
  nearestPointIndex,
  clientToViewBoxX,
  tooltipAlign,
  type ChartPoint,
  type UseChartTooltipOptions,
  type ChartTooltipState,
} from "./chart-tooltip";
// 第4弾・共通部品（あられ）
export { SectionReveal } from "./section-reveal";
export { ScrollTint, type ScrollTintProps } from "./scroll-tint";
export {
  KenBurns,
  HeroHeading,
  splitHeading,
  heroIndex,
  heroStyle,
  HERO_MAX_PIECES,
  HERO_STAGGER_MAX,
  type KenBurnsProps,
  type KenBurnsDirection,
  type HeroHeadingProps,
  type HeroSplit,
} from "./hero";
export { SaveButton, useSaveButton, type SaveButtonProps, type UseSaveButtonOptions } from "./save-button";
export { saveReducer, resolveSaveTiming, saveAnnouncement, SAVE_TIMING, type SaveState, type SaveEvent, type SaveTiming } from "./save-state";
export { DistributionBar, distPosition, distBand, type DistributionBarProps } from "./distribution";
export { FloatingField, useShake, shakeAttr, type FloatingFieldProps } from "./field";
export { useExit, exitDelay, EXIT_DURATION, type UseExitOptions } from "./exit";
export { BackToTop, shouldShowTop, topScrollBehavior, BACK_TO_TOP_THRESHOLD, type BackToTopProps } from "./back-to-top";
