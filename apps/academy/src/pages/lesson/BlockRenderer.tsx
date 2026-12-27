import type { Block } from '@academy/shared';
import { diagrams } from '../../diagrams/index.ts';
import { widgets } from '../../widgets/index.ts';
import { Callout } from '../../components/blocks/Callout.tsx';
import { ExampleBlock } from '../../components/blocks/ExampleBlock.tsx';
import { ExerciseBlock } from '../../components/exercise/ExerciseBlock.tsx';
import { Markdown } from '../../components/Markdown.tsx';
import { workspaceGroups } from './workspace.ts';

function RenderBlock(props: { block: Block }) {
  const { block } = props;
  switch (block.type) {
    case 'markdown':
      return <Markdown>{block.markdown}</Markdown>;
    case 'callout':
      return <Callout tone={block.tone} markdown={block.markdown} />;
    case 'example':
      return <ExampleBlock code={block.code} runnable={block.runnable} />;
    case 'diagram': {
      const Diagram = diagrams[block.name];
      return <Diagram />;
    }
    case 'widget': {
      const Widget = widgets[block.name];
      return <Widget />;
    }
    case 'exercise':
      return <ExerciseBlock exerciseId={block.exerciseId} />;
  }
}

/**
 * Renders a step's blocks. On wide screens (lg, 1024 px and up) a step with a code exercise
 * puts the exercise beside the step content; below that, and for other steps, blocks stack in
 * the authored order. The DOM keeps that order at every width, so reading and Tab order match.
 */
export function BlockRenderer(props: { blocks: Block[]; codeExerciseIds?: ReadonlySet<string> }) {
  const groups = workspaceGroups(props.blocks, props.codeExerciseIds ?? new Set());
  if (!groups) {
    return (
      <div className="space-y-6">
        {props.blocks.map((block, i) => (
          <RenderBlock key={i} block={block} />
        ))}
      </div>
    );
  }
  return (
    <div className="space-y-6 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] lg:items-start lg:gap-6 lg:space-y-0">
      {groups.map((group) => (
        <div
          key={group.blocks[0]!.index}
          className={`space-y-6 ${group.column === 'panel' ? 'lg:col-start-2' : 'lg:col-start-1'}`}
        >
          {group.blocks.map(({ block, index }) => (
            <RenderBlock key={index} block={block} />
          ))}
        </div>
      ))}
    </div>
  );
}
