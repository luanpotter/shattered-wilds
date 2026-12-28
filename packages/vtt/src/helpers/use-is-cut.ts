import { useCallback, useState } from 'react';

/** Whether the content of the element with the ref does not fit in it, which can change as the window is resized. */
export const useIsCut = () => {
	const [isCut, setIsCut] = useState(false);
	const ref = useCallback((element: HTMLElement | null) => {
		if (!element) return undefined;

		const { ResizeObserver } = element.ownerDocument.defaultView!; // it can be in a window of its own
		const observer = new ResizeObserver(() => setIsCut(element.scrollHeight > element.clientHeight));
		observer.observe(element);
		return () => observer.disconnect();
	}, []);
	return { isCut, ref };
};
