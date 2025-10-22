import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"

interface AutoFixDetailsProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    fixes: {
        type: string;
        description: string;
        before: string;
        after: string;
    }[];
}

export function AutoFixDetailsDialog({ open, onOpenChange, fixes }: AutoFixDetailsProps) {
    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-w-[800px]">
                <DialogHeader>
                    <DialogTitle>Szczegóły automatycznych poprawek</DialogTitle>
                    <DialogDescription>
                        Lista wprowadzonych zmian w grafiku
                    </DialogDescription>
                </DialogHeader>
                <div className="space-y-4 mt-4">
                    {fixes.map((fix, index) => (
                        <div key={index} className="border rounded-lg p-4">
                            <h4 className="font-semibold mb-2">{fix.type}</h4>
                            <p className="text-sm text-muted-foreground mb-4">{fix.description}</p>
                            <Tabs defaultValue="before">
                                <TabsList>
                                    <TabsTrigger value="before">Przed</TabsTrigger>
                                    <TabsTrigger value="after">Po</TabsTrigger>
                                </TabsList>
                                <TabsContent value="before">
                                    <pre className="bg-muted p-2 rounded text-xs">{fix.before}</pre>
                                </TabsContent>
                                <TabsContent value="after">
                                    <pre className="bg-muted p-2 rounded text-xs">{fix.after}</pre>
                                </TabsContent>
                            </Tabs>
                        </div>
                    ))}
                </div>
            </DialogContent>
        </Dialog>
    )
}