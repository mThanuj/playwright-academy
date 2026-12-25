import type { Block } from '@academy/shared';
import { diagrams } from '../../diagrams/index.ts';
import { widgets } from '../../widgets/index.ts';
import { Callout } from '../../components/blocks/Callout.tsx';
import { ExampleBlock } from '../../components/blocks/ExampleBlock.tsx';
import { ExerciseBlock } from '../../components/exercise/ExerciseBlock.tsx';
import { Markdown } from '../../components/Markdown.tsx';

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

export function BlockRenderer(props: { blocks: Block[] }) {
  return (
    <div className="space-y-6">
      {props.blocks.map((block, i) => (
        <RenderBlock key={i} block={block} />
      ))}
    </div>
  );
}
