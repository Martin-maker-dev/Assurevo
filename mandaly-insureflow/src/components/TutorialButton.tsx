import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { PlayCircle } from "lucide-react";

interface TutorialButtonProps {
    videoUrl?: string;
    title?: string;
    description?: string;
}

export const TutorialButton = ({
    videoUrl = "https://www.loom.com/embed/530e1c9d2806434cb1fd93c890ab4b23",
    title = "Tutoriel",
    description = "Regardez cette vidéo pour découvrir comment utiliser cette fonctionnalité"
}: TutorialButtonProps) => {
    const [open, setOpen] = useState(false);

    // Convert Tella.tv URLs to embed format
    const getEmbedUrl = (url: string) => {
        // If it's a tella.tv URL without /embed, convert it
        if (url.includes('tella.tv/video/') && !url.includes('/embed')) {
            // Extract video ID from URL like: https://www.tella.tv/video/VIDEO_ID
            const videoIdMatch = url.match(/tella\.tv\/video\/([^/?]+)/);
            if (videoIdMatch && videoIdMatch[1]) {
                return `https://www.tella.tv/video/${videoIdMatch[1]}/embed`;
            }
        }
        return url;
    };

    const embedUrl = getEmbedUrl(videoUrl);

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
                <Button variant="outline" className="gap-2 h-10 px-5 text-sm">
                    <PlayCircle className="h-4 w-4" />
                    Tutoriel
                </Button>
            </DialogTrigger>
            <DialogContent className="max-w-4xl max-h-[90vh]">
                <DialogHeader>
                    <DialogTitle>{title}</DialogTitle>
                    <DialogDescription>{description}</DialogDescription>
                </DialogHeader>
                <div className="aspect-video w-full">
                    <iframe
                        src={embedUrl}
                        frameBorder="0"
                        allowFullScreen
                        className="w-full h-full rounded-lg"
                        title={title}
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    />
                </div>
            </DialogContent>
        </Dialog>
    );
};
