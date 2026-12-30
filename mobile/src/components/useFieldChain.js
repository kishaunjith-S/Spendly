import { useRef } from 'react';

/**
 * Links a form's boxes in order: the keyboard's Next key moves to the following box, and the
 * last box's key runs onDone (or just closes the keyboard when there's no onDone).
 * Spread chain(i) onto the i-th TextField.
 */
export function useFieldChain(count, onDone) {
  const refs = useRef([]);
  return (index) => {
    const last = index === count - 1;
    return {
      ref: (element) => {
        refs.current[index] = element;
      },
      returnKeyType: last ? 'done' : 'next',
      submitBehavior: last ? 'blurAndSubmit' : 'submit',
      onSubmitEditing: () => (last ? onDone?.() : refs.current[index + 1]?.focus()),
    };
  };
}
