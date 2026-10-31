import { useRef } from 'react';
import { Button, type ButtonProps } from '@/components/ui/Button';
import { ACCEPTED_FILE_TYPES } from './classify-file';
import { importIntoDocument } from './import-into-document';

/** A button that opens the system file picker and imports whatever the user picks. */
export function AddFilesButton({ onClick, ...props }: ButtonProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  return (
    <>
      <Button
        {...props}
        onClick={(event) => {
          onClick?.(event);
          inputRef.current?.click();
        }}
      />
      <input
        ref={inputRef}
        type="file"
        multiple
        accept={ACCEPTED_FILE_TYPES}
        hidden
        tabIndex={-1}
        onChange={(event) => {
          const files = [...(event.currentTarget.files ?? [])];
          // Reset so picking the same file again still fires a change event.
          event.currentTarget.value = '';
          void importIntoDocument(files);
        }}
      />
    </>
  );
}
