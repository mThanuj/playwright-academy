import type { DiagramName } from '@academy/shared';
import type { ComponentType } from 'react';
import { FolderTreeDiagram } from './FolderTreeDiagram.tsx';

export const diagrams: Record<DiagramName, ComponentType> = { 'folder-tree': FolderTreeDiagram };
