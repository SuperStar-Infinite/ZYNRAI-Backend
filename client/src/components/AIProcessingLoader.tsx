import React, { useState, useEffect } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { 
  Brain, 
  FileText, 
  Search, 
  CheckCircle, 
  Sparkles,
  Zap,
  Shield,
  Target
} from 'lucide-react';

interface AIProcessingStage {
  id: string;
  title: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
  color: string;
  duration: number; // estimated duration in ms
}

const AI_STAGES: AIProcessingStage[] = [
  {
    id: 'extraction',
    title: 'Content Extraction',
    description: 'Reading menu text with advanced OCR',
    icon: FileText,
    color: 'text-blue-500',
    duration: 3000
  },
  {
    id: 'parsing',
    title: 'AI Parsing',
    description: 'Intelligently extracting menu items',
    icon: Brain,
    color: 'text-purple-500',
    duration: 8000
  },
  {
    id: 'validation',
    title: 'Quality Validation',
    description: 'Cross-referencing and correcting data',
    icon: Shield,
    color: 'text-amber-500',
    duration: 6000
  },
  {
    id: 'optimization',
    title: 'Final Optimization',
    description: 'Ensuring maximum accuracy',
    icon: Target,
    color: 'text-green-500',
    duration: 4000
  }
];

interface AIProcessingLoaderProps {
  isProcessing: boolean;
  currentStage?: string;
  progress?: number;
  itemCount?: number;
  onComplete?: () => void;
}

export function AIProcessingLoader({ 
  isProcessing, 
  currentStage, 
  progress = 0,
  itemCount = 0,
  onComplete 
}: AIProcessingLoaderProps) {
  const [activeStageIndex, setActiveStageIndex] = useState(0);
  const [stageProgress, setStageProgress] = useState(0);
  const [completedStages, setCompletedStages] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (!isProcessing) {
      setActiveStageIndex(0);
      setStageProgress(0);
      setCompletedStages(new Set());
      return;
    }

    // Determine current stage based on progress or explicit stage
    if (currentStage) {
      const stageIndex = AI_STAGES.findIndex(stage => stage.id === currentStage);
      if (stageIndex !== -1) {
        setActiveStageIndex(stageIndex);
        // Mark previous stages as completed
        const completed = new Set(AI_STAGES.slice(0, stageIndex).map(s => s.id));
        setCompletedStages(completed);
      }
    } else {
      // Auto-progress based on time for smooth UX
      const totalDuration = AI_STAGES.reduce((sum, stage) => sum + stage.duration, 0);
      const progressRatio = Math.min(progress / 100, 1);
      let cumulativeDuration = 0;
      
      for (let i = 0; i < AI_STAGES.length; i++) {
        cumulativeDuration += AI_STAGES[i].duration;
        if (progressRatio <= cumulativeDuration / totalDuration) {
          setActiveStageIndex(i);
          const stageStart = (cumulativeDuration - AI_STAGES[i].duration) / totalDuration;
          const stageEnd = cumulativeDuration / totalDuration;
          const stageProgress = ((progressRatio - stageStart) / (stageEnd - stageStart)) * 100;
          setStageProgress(Math.max(0, Math.min(100, stageProgress)));
          break;
        }
      }
    }
  }, [isProcessing, currentStage, progress]);

  useEffect(() => {
    if (progress >= 100 && onComplete) {
      setTimeout(onComplete, 1000);
    }
  }, [progress, onComplete]);

  if (!isProcessing) return null;

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <Card className="w-full max-w-2xl bg-white/95 backdrop-blur border-0 shadow-2xl">
        <CardContent className="p-8">
          {/* Header */}
          <div className="text-center mb-8">
            <div className="flex items-center justify-center mb-4">
              <div className="relative">
                <Sparkles className="h-8 w-8 text-purple-500 animate-pulse" />
                <div className="absolute inset-0 bg-purple-500/20 rounded-full animate-ping" />
              </div>
            </div>
            <h2 className="text-2xl font-bold text-gray-900 mb-2">
              AI Menu Processing
            </h2>
            <p className="text-gray-600">
              Advanced AI is analyzing your menu with multiple validation stages
            </p>
          </div>

          {/* Overall Progress */}
          <div className="mb-8">
            <div className="flex justify-between items-center mb-2">
              <span className="text-sm font-medium text-gray-700">Overall Progress</span>
              <span className="text-sm text-gray-500">{Math.round(progress)}%</span>
            </div>
            <Progress value={progress} className="h-3 bg-gray-100">
              <div 
                className="h-full bg-gradient-to-r from-purple-500 to-blue-500 rounded-full transition-all duration-300 ease-out"
                style={{ width: `${progress}%` }}
              />
            </Progress>
          </div>

          {/* Processing Stages */}
          <div className="space-y-4 mb-6">
            {AI_STAGES.map((stage, index) => {
              const isActive = index === activeStageIndex;
              const isCompleted = completedStages.has(stage.id);
              const IconComponent = stage.icon;
              
              return (
                <div 
                  key={stage.id}
                  className={`flex items-center p-4 rounded-lg transition-all duration-300 ${
                    isActive 
                      ? 'bg-gradient-to-r from-purple-50 to-blue-50 border-2 border-purple-200' 
                      : isCompleted
                        ? 'bg-green-50 border border-green-200'
                        : 'bg-gray-50 border border-gray-200'
                  }`}
                >
                  <div className={`flex-shrink-0 mr-4 ${
                    isCompleted ? 'text-green-500' : stage.color
                  }`}>
                    {isCompleted ? (
                      <CheckCircle className="h-6 w-6" />
                    ) : (
                      <IconComponent className={`h-6 w-6 ${isActive ? 'animate-pulse' : ''}`} />
                    )}
                  </div>
                  
                  <div className="flex-1">
                    <div className="flex items-center justify-between mb-1">
                      <h3 className={`font-semibold ${
                        isActive ? 'text-purple-900' : isCompleted ? 'text-green-900' : 'text-gray-700'
                      }`}>
                        {stage.title}
                      </h3>
                      <div className="flex items-center space-x-2">
                        {isActive && (
                          <Badge variant="outline" className="bg-purple-100 text-purple-700 border-purple-300">
                            <Zap className="h-3 w-3 mr-1" />
                            Processing
                          </Badge>
                        )}
                        {isCompleted && (
                          <Badge variant="outline" className="bg-green-100 text-green-700 border-green-300">
                            <CheckCircle className="h-3 w-3 mr-1" />
                            Complete
                          </Badge>
                        )}
                      </div>
                    </div>
                    <p className={`text-sm ${
                      isActive ? 'text-purple-700' : isCompleted ? 'text-green-700' : 'text-gray-600'
                    }`}>
                      {stage.description}
                    </p>
                    
                    {/* Stage-specific progress */}
                    {isActive && (
                      <div className="mt-2">
                        <Progress value={stageProgress} className="h-2">
                          <div 
                            className="h-full bg-gradient-to-r from-purple-400 to-blue-400 rounded-full transition-all duration-200"
                            style={{ width: `${stageProgress}%` }}
                          />
                        </Progress>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Stats */}
          {itemCount > 0 && (
            <div className="bg-gradient-to-r from-purple-50 to-blue-50 rounded-lg p-4 border border-purple-200">
              <div className="flex items-center justify-between text-sm">
                <span className="text-purple-700 font-medium">Items Detected:</span>
                <span className="text-purple-900 font-bold">{itemCount}</span>
              </div>
            </div>
          )}

          {/* Processing Indicators */}
          <div className="flex justify-center space-x-2 mt-6">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="w-2 h-2 bg-purple-400 rounded-full animate-pulse"
                style={{
                  animationDelay: `${i * 0.3}s`,
                  animationDuration: '1.5s'
                }}
              />
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}