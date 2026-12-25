import type { WidgetName } from '@academy/shared';
import type { ComponentType } from 'react';
import { TerminalSim } from './terminal-sim/TerminalSim.tsx';

export const widgets: Record<WidgetName, ComponentType> = { 'terminal-sim': TerminalSim };
