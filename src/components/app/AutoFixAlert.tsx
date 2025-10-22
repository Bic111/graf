import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { InfoCircledIcon } from "@radix-ui/react-icons"

interface AutoFixAlertProps {
    onShowDetails: () => void;
}

export function AutoFixAlert({ onShowDetails }: AutoFixAlertProps) {
    return (
        <Alert>
            <InfoCircledIcon className="h-4 w-4" />
            <AlertTitle>Zastosowano automatyczne poprawki</AlertTitle>
            <AlertDescription className="flex items-center justify-between">
                <span>
                    Niektóre problemy w grafiku zostały automatycznie naprawione.
                </span>
                <Button 
                    variant="outline" 
                    size="sm"
                    onClick={onShowDetails}
                >
                    Pokaż szczegóły
                </Button>
            </AlertDescription>
        </Alert>
    )
}