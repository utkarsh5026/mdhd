import { ChevronRight } from 'lucide-react';
import { memo, useCallback, useEffect, useMemo, useState } from 'react';

import { cn } from '@/lib/utils';
import {
  buildSectionTree,
  findAncestorIds,
  getDefaultExpandedIds,
} from '@/services/section/queries';
import type { FlatSection, TreeSection } from '@/services/section/types';

interface TreeOfContentsProps {
  sections: FlatSection[];
  currentIndex: number;
  readSections: Set<number>;
  showProgress: boolean;
  handleSelectCard: (index: number) => void;
}

const normalizeTitle = (title: string): string => {
  return title.replace(/^#+\s*/, '').trim();
};

const areSetsEqual = (a: Set<number>, b: Set<number>): boolean => {
  if (a.size !== b.size) return false;
  for (const item of a) {
    if (!b.has(item)) return false;
  }
  return true;
};

export const TreeOfContents = memo<TreeOfContentsProps>(
  ({ sections, currentIndex, readSections, showProgress, handleSelectCard }) => {
    // Build tree from flat sections
    const tree = useMemo(() => buildSectionTree(sections), [sections]);

    // Track expanded state - key is flat section id
    const [expandedIds, setExpandedIds] = useState<Set<number>>(() =>
      getDefaultExpandedIds(sections)
    );

    // Toggle expand/collapse
    const toggleExpanded = useCallback((id: number) => {
      setExpandedIds((prev) => {
        const next = new Set(prev);
        if (next.has(id)) {
          next.delete(id);
        } else {
          next.add(id);
        }
        return next;
      });
    }, []);

    // Auto-expand parent when navigating to collapsed child
    useEffect(() => {
      const ancestorIds = findAncestorIds(tree, currentIndex);
      if (ancestorIds.length > 0) {
        setExpandedIds((prev) => {
          const next = new Set(prev);
          let hasChanges = false;
          for (const id of ancestorIds) {
            if (!next.has(id)) {
              next.add(id);
              hasChanges = true;
            }
          }
          return hasChanges ? next : prev;
        });
      }
    }, [currentIndex, tree]);

    // Reset expanded state when content changes
    useEffect(() => {
      setExpandedIds(getDefaultExpandedIds(sections));
    }, [sections]);

    if (tree.length === 0) {
      return (
        <div className="text-center py-8 text-muted-foreground text-sm">No sections found</div>
      );
    }

    return (
      <div className="p-2">
        <div className="space-y-0.5">
          {tree.map((node) => (
            <TreeNode
              key={node.id}
              node={node}
              depth={0}
              currentIndex={currentIndex}
              readSections={readSections}
              showProgress={showProgress}
              expandedIds={expandedIds}
              onToggleExpanded={toggleExpanded}
              onSelect={handleSelectCard}
            />
          ))}
        </div>
      </div>
    );
  }
);

TreeOfContents.displayName = 'TreeOfContents';

// TreeNode Component (Recursive)

interface TreeNodeProps {
  node: TreeSection;
  depth: number;
  currentIndex: number;
  readSections: Set<number>;
  showProgress: boolean;
  expandedIds: Set<number>;
  onToggleExpanded: (id: number) => void;
  onSelect: (index: number) => void;
}

const TreeNode = memo<TreeNodeProps>(
  ({
    node,
    depth,
    currentIndex,
    readSections,
    showProgress,
    expandedIds,
    onToggleExpanded,
    onSelect,
  }) => {
    const isExpanded = expandedIds.has(node.id);
    // The tree lists a title again as its own first child. Once is enough here.
    const children = node.children.filter((child) => child.id !== node.id);
    const hasChildren = children.length > 0;
    const isActive = node.id === currentIndex;
    const isRead = readSections.has(node.id);

    return (
      <>
        <TreeNodeButton
          node={node}
          depth={depth}
          isActive={isActive}
          isRead={isRead}
          showProgress={showProgress}
          hasChildren={hasChildren}
          isExpanded={isExpanded}
          onToggleExpanded={() => onToggleExpanded(node.id)}
          onSelect={() => onSelect(node.id)}
        />

        {/* Children - render if expanded and has children */}
        {hasChildren && isExpanded && (
          <div>
            {children.map((child) => (
              <TreeNode
                key={child.id}
                node={child}
                depth={depth + 1}
                currentIndex={currentIndex}
                readSections={readSections}
                showProgress={showProgress}
                expandedIds={expandedIds}
                onToggleExpanded={onToggleExpanded}
                onSelect={onSelect}
              />
            ))}
          </div>
        )}
      </>
    );
  },
  (prev, next) => {
    // Optimized comparison - only re-render when relevant props change
    return (
      prev.node === next.node &&
      prev.depth === next.depth &&
      prev.currentIndex === next.currentIndex &&
      prev.showProgress === next.showProgress &&
      prev.expandedIds === next.expandedIds &&
      areSetsEqual(prev.readSections, next.readSections) &&
      prev.onToggleExpanded === next.onToggleExpanded &&
      prev.onSelect === next.onSelect
    );
  }
);

TreeNode.displayName = 'TreeNode';

// TreeNodeButton Component

interface TreeNodeButtonProps {
  node: TreeSection;
  depth: number;
  isActive: boolean;
  isRead: boolean;
  showProgress: boolean;
  hasChildren: boolean;
  isExpanded: boolean;
  onToggleExpanded: () => void;
  onSelect: () => void;
}

const TreeNodeButton = memo<TreeNodeButtonProps>(
  ({
    node,
    depth,
    isActive,
    isRead,
    showProgress,
    hasChildren,
    isExpanded,
    onToggleExpanded,
    onSelect,
  }) => {
    const displayTitle = normalizeTitle(node.title);
    const paddingLeft = depth * 16 + 12; // Indentation based on depth

    const handleButtonClick = () => {
      if (hasChildren && !isExpanded) {
        // When collapsed, clicking button only expands (doesn't select yet)
        // This prevents closing sheets/menus before seeing the children
        onToggleExpanded();
      } else if (hasChildren && isExpanded && isActive) {
        // When expanded and already selected, clicking button collapses
        onToggleExpanded();
      } else {
        // Otherwise, clicking button selects
        onSelect();
      }
    };

    const handleChevronClick = (e: React.MouseEvent) => {
      e.stopPropagation();
      // Chevron only toggles expansion, never selects
      onToggleExpanded();
    };

    return (
      <button
        style={{ paddingLeft: `${paddingLeft}px` }}
        className={cn(
          'group w-full text-left pr-3 py-2 rounded-lg text-base',
          'flex items-center gap-1.5',
          'transition-colors duration-150',
          !isActive && 'hover:bg-accent',
          isActive && 'bg-cyan text-foreground font-bold',
          !isActive && isRead && showProgress && 'text-muted-foreground',
          !isActive && !isRead && 'text-foreground'
        )}
        onClick={handleButtonClick}
      >
        {/* Expand/collapse chevron */}
        {hasChildren ? (
          <span
            onClick={handleChevronClick}
            className="p-0.5 hover:bg-secondary/60 rounded-sm cursor-pointer"
          >
            <ChevronRight
              className={cn(
                'h-4 w-4 text-muted-foreground transition-transform duration-200',
                isExpanded && 'rotate-90'
              )}
            />
          </span>
        ) : (
          <span className="w-5" />
        )}

        {/* Hierarchical number */}
        <span
          className={cn(
            'min-w-5 tabular-nums',
            isActive ? 'text-foreground' : 'text-muted-foreground'
          )}
        >
          {node.localIndex}.
        </span>

        {/* Title */}
        <span className="line-clamp-2 flex-1 leading-snug">{displayTitle}</span>
      </button>
    );
  }
);

TreeNodeButton.displayName = 'TreeNodeButton';

export default TreeOfContents;
