import { useState } from 'react';

import { useTabsActions } from '@/components/features/tabs';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';

interface PasteDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/** A place to paste or type, for devices where Ctrl+V has nothing to land on. */
const PasteDialog: React.FC<PasteDialogProps> = ({ open, onOpenChange }) => {
  const { createFromPaste } = useTabsActions();
  const [text, setText] = useState('');

  const handleRead = async () => {
    if (!(await createFromPaste(text))) return;
    setText('');
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Paste some text</DialogTitle>
          <DialogDescription>
            Markdown or plain. Its first heading becomes the title.
          </DialogDescription>
        </DialogHeader>
        <Textarea
          autoFocus
          dir="auto"
          aria-label="Text to read"
          value={text}
          onChange={(event) => setText(event.target.value)}
          className="field-sizing-fixed h-[min(46vh,26rem)] resize-none font-mono"
        />
        <DialogFooter>
          <Button onClick={() => void handleRead()} disabled={!text.trim()}>
            Read it
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default PasteDialog;
