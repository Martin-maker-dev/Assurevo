import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

interface WorkflowStepperProps {
  currentStep: number;
  steps: { label: string; shortLabel?: string }[];
}

const WorkflowStepper = ({ currentStep, steps }: WorkflowStepperProps) => {
  return (
    <div className="flex items-center justify-center gap-2 mb-8">
      {steps.map((step, index) => {
        const stepNumber = index + 1;
        const isActive = currentStep === stepNumber;
        const isCompleted = currentStep > stepNumber;

        return (
          <div key={stepNumber} className="flex items-center gap-2">
            {index > 0 && <div className="h-px w-8 sm:w-12 bg-border/50" />}

            <div className="flex items-center gap-2">
              <div
                className={cn(
                  "h-8 w-8 rounded-full flex items-center justify-center text-xs font-medium transition-all duration-300",
                  isActive
                    ? "bg-gradient-primary text-white shadow-glow"
                    : isCompleted
                    ? "bg-primary/10 text-primary"
                    : "bg-muted text-muted-foreground"
                )}
              >
                {isCompleted ? <Check className="w-4 h-4" /> : stepNumber}
              </div>
              <span
                className={cn(
                  "text-sm font-light transition-colors hidden sm:inline",
                  isActive ? "text-foreground" : "text-muted-foreground"
                )}
              >
                {step.shortLabel || step.label}
              </span>
            </div>
          </div>
        );
      })}
    </div>
  );
};

export default WorkflowStepper;
