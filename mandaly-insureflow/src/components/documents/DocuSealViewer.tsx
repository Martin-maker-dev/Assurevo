import { useEffect, useRef } from 'react';
import { Card } from '@/components/ui/card';
import { Loader2 } from 'lucide-react';

interface DocuSealViewerProps {
    docusealUrl: string;
    onComplete?: () => void;
    className?: string;
}

// Declare docuseal-form custom element
declare module 'react' {
    interface HTMLAttributes<T> {
        'data-src'?: string;
    }
}

declare global {
    interface Window {
        addEventListener(type: 'docuseal:completed', listener: () => void): void;
        removeEventListener(type: 'docuseal:completed', listener: () => void): void;
    }
}

// eslint-disable-next-line @typescript-eslint/no-namespace
declare namespace JSX {
    interface IntrinsicElements {
        'docuseal-form': React.DetailedHTMLProps<React.HTMLAttributes<HTMLElement> & {
            'data-src': string;
        }, HTMLElement>;
    }
}

export const DocuSealViewer = ({ docusealUrl, onComplete, className }: DocuSealViewerProps) => {
    const scriptLoaded = useRef(false);

    useEffect(() => {
        // Load DocuSeal script if not already loaded
        if (!scriptLoaded.current && !document.querySelector('script[src*="docuseal"]')) {
            const script = document.createElement('script');
            script.src = 'https://cdn.docuseal.eu/js/form.js';
            script.async = true;
            document.head.appendChild(script);
            scriptLoaded.current = true;

            // Listen for DocuSeal completion event
            if (onComplete) {
                window.addEventListener('docuseal:completed', onComplete);
                return () => {
                    window.removeEventListener('docuseal:completed', onComplete);
                };
            }
        }
    }, [onComplete]);

    if (!docusealUrl) {
        return (
            <Card className="p-8 text-center">
                <Loader2 className="w-8 h-8 animate-spin mx-auto text-muted-foreground" />
                <p className="mt-4 text-sm text-muted-foreground">Chargement du document...</p>
            </Card>
        );
    }

    return (
        <div className={className}>
            <docuseal-form data-src={docusealUrl} />
        </div>
    );
};

export default DocuSealViewer;
