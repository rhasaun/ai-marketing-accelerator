// src/lib/types.ts
export interface CampaignAsset {
    id: string;
    type: 'image' | 'video' | 'copy' | 'data';
    url: string;
    filename: string;
    size: number;
    uploadedAt: Date;
    analysis?: AssetAnalysis;
  }
  
  export interface AssetAnalysis {
    visualElements?: {
      colors: string[];
      style: string;
      mood: string;
      brandCompliance: number;
    };
    textAnalysis?: {
      sentiment: number;
      readability: number;
      engagement: number;
      keyMessages: string[];
    };
    performancePrediction?: {
      expectedCTR: number;
      audienceResonance: number;
      optimizationSuggestions: string[];
    };
  }
  
  export interface Campaign {
    id: string;
    name: string;
    description: string;
    assets: CampaignAsset[];
    insights: CampaignInsight[];
    createdAt: Date;
    updatedAt: Date;
  }
  
  export interface CampaignInsight {
    id: string;
    type: 'optimization' | 'prediction' | 'attribution' | 'performance';
    title: string;
    description: string;
    impact: 'high' | 'medium' | 'low';
    confidence: number;
    recommendation: string;
    metrics?: Record<string, number>;
  }
  
  // src/lib/openai.ts
  import OpenAI from 'openai';
  
  const openai = new OpenAI({
    apiKey: process.env.OPENAI_API_KEY,
  });
  
  export class AIAnalysisService {
    async analyzeCampaignAsset(asset: CampaignAsset): Promise<AssetAnalysis> {
      try {
        if (asset.type === 'image') {
          return await this.analyzeImage(asset.url);
        } else if (asset.type === 'copy') {
          return await this.analyzeCopy(asset.url);
        }
        throw new Error(`Unsupported asset type: ${asset.type}`);
      } catch (error) {
        console.error('AI analysis failed:', error);
        throw error;
      }
    }
  
    private async analyzeImage(imageUrl: string): Promise<AssetAnalysis> {
      const response = await openai.chat.completions.create({
        model: "gpt-4-vision-preview",
        messages: [
          {
            role: "user",
            content: [
              {
                type: "text",
                text: `Analyze this marketing image for:
                  1. Visual elements (colors, style, mood)
                  2. Brand compliance and consistency
                  3. Predicted audience engagement
                  4. Optimization suggestions
                  
                  Return a structured JSON analysis.`
              },
              {
                type: "image_url",
                image_url: { url: imageUrl }
              }
            ]
          }
        ],
        max_tokens: 1000
      });
  
      const analysis = JSON.parse(response.choices[0].message.content || '{}');
      
      return {
        visualElements: {
          colors: analysis.colors || [],
          style: analysis.style || 'Unknown',
          mood: analysis.mood || 'Neutral',
          brandCompliance: analysis.brandCompliance || 0.5
        },
        performancePrediction: {
          expectedCTR: analysis.expectedCTR || 0.02,
          audienceResonance: analysis.audienceResonance || 0.5,
          optimizationSuggestions: analysis.optimizationSuggestions || []
        }
      };
    }
  
    private async analyzeCopy(copyContent: string): Promise<AssetAnalysis> {
      const response = await openai.chat.completions.create({
        model: "gpt-4-turbo-preview",
        messages: [
          {
            role: "system",
            content: "You are an expert marketing analyst. Analyze marketing copy and return structured insights."
          },
          {
            role: "user",
            content: `Analyze this marketing copy:
              "${copyContent}"
              
              Provide analysis on:
              1. Sentiment score (-1 to 1)
              2. Readability score (0 to 1)
              3. Engagement potential (0 to 1)
              4. Key messages extracted
              5. Optimization suggestions
              
              Return as structured JSON.`
          }
        ],
        max_tokens: 800
      });
  
      const analysis = JSON.parse(response.choices[0].message.content || '{}');
      
      return {
        textAnalysis: {
          sentiment: analysis.sentiment || 0,
          readability: analysis.readability || 0.5,
          engagement: analysis.engagement || 0.5,
          keyMessages: analysis.keyMessages || []
        },
        performancePrediction: {
          expectedCTR: analysis.expectedCTR || 0.02,
          audienceResonance: analysis.audienceResonance || 0.5,
          optimizationSuggestions: analysis.optimizationSuggestions || []
        }
      };
    }
  
    async generateCampaignInsights(assets: CampaignAsset[]): Promise<CampaignInsight[]> {
      const analyses = assets.map(asset => asset.analysis).filter(Boolean);
      
      const response = await openai.chat.completions.create({
        model: "gpt-4-turbo-preview",
        messages: [
          {
            role: "system",
            content: `You are a senior marketing strategist. Generate executive-level insights 
                     from campaign asset analyses. Focus on business impact, ROI optimization, 
                     and strategic recommendations.`
          },
          {
            role: "user",
            content: `Based on these asset analyses: ${JSON.stringify(analyses)}
              
              Generate 3-5 high-impact insights covering:
              1. Performance optimization opportunities
              2. Creative effectiveness predictions
              3. Attribution and channel recommendations
              4. Budget allocation suggestions
              5. Risk assessments
              
              Format as array of insight objects with type, title, description, 
              impact level, confidence score, and specific recommendations.`
          }
        ],
        max_tokens: 1500
      });
  
      return JSON.parse(response.choices[0].message.content || '[]');
    }
  }
  
  // src/components/upload/FileUpload.tsx
  'use client';
  
  import { useCallback, useState } from 'react';
  import { useDropzone } from 'react-dropzone';
  import { Upload, File, Image, FileText, BarChart } from 'lucide-react';
  import { cn } from '@/lib/utils';
  import { CampaignAsset } from '@/lib/types';
  
  interface FileUploadProps {
    onFilesUploaded: (files: File[]) => void;
    maxFiles?: number;
    acceptedTypes?: Record<string, string[]>;
    className?: string;
  }
  
  export default function FileUpload({
    onFilesUploaded,
    maxFiles = 10,
    acceptedTypes = {
      'image/*': ['.png', '.jpg', '.jpeg', '.gif', '.webp'],
      'text/*': ['.txt', '.md'],
      'application/pdf': ['.pdf'],
      'text/csv': ['.csv'],
      'application/vnd.ms-excel': ['.xls'],
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['.xlsx']
    },
    className
  }: FileUploadProps) {
    const [uploadedFiles, setUploadedFiles] = useState<File[]>([]);
    const [isUploading, setIsUploading] = useState(false);
  
    const onDrop = useCallback(async (acceptedFiles: File[]) => {
      setIsUploading(true);
      
      try {
        const newFiles = [...uploadedFiles, ...acceptedFiles].slice(0, maxFiles);
        setUploadedFiles(newFiles);
        onFilesUploaded(newFiles);
      } catch (error) {
        console.error('Upload failed:', error);
      } finally {
        setIsUploading(false);
      }
    }, [uploadedFiles, maxFiles, onFilesUploaded]);
  
    const { getRootProps, getInputProps, isDragActive } = useDropzone({
      onDrop,
      accept: acceptedTypes,
      maxFiles,
      multiple: true
    });
  
    const getFileIcon = (file: File) => {
      if (file.type.startsWith('image/')) return <Image className="h-5 w-5" />;
      if (file.type.includes('csv') || file.type.includes('excel')) return <BarChart className="h-5 w-5" />;
      if (file.type.includes('pdf') || file.type.includes('text')) return <FileText className="h-5 w-5" />;
      return <File className="h-5 w-5" />;
    };
  
    const removeFile = (index: number) => {
      const newFiles = uploadedFiles.filter((_, i) => i !== index);
      setUploadedFiles(newFiles);
      onFilesUploaded(newFiles);
    };
  
    return (
      <div className={cn("space-y-4", className)}>
        <div
          {...getRootProps()}
          className={cn(
            "border-2 border-dashed rounded-lg p-8 text-center cursor-pointer transition-colors",
            isDragActive
              ? "border-blue-500 bg-blue-50"
              : "border-gray-300 hover:border-gray-400",
            isUploading && "opacity-50 cursor-not-allowed"
          )}
        >
          <input {...getInputProps()} />
          <Upload className="mx-auto h-12 w-12 text-gray-400 mb-4" />
          {isDragActive ? (
            <p className="text-lg text-blue-600">Drop files here...</p>
          ) : (
            <div>
              <p className="text-lg font-medium text-gray-700 mb-2">
                Drag & drop marketing assets here
              </p>
              <p className="text-sm text-gray-500 mb-4">
                or click to select files
              </p>
              <p className="text-xs text-gray-400">
                Supports images, documents, CSV data files (max {maxFiles} files)
              </p>
            </div>
          )}
        </div>
  
        {uploadedFiles.length > 0 && (
          <div className="space-y-2">
            <h3 className="font-medium text-gray-700">Uploaded Files ({uploadedFiles.length})</h3>
            <div className="space-y-2">
              {uploadedFiles.map((file, index) => (
                <div
                  key={`${file.name}-${index}`}
                  className="flex items-center justify-between p-3 bg-gray-50 rounded-lg"
                >
                  <div className="flex items-center space-x-3">
                    {getFileIcon(file)}
                    <div>
                      <p className="text-sm font-medium text-gray-700">{file.name}</p>
                      <p className="text-xs text-gray-500">
                        {(file.size / 1024 / 1024).toFixed(2)} MB
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => removeFile(index)}
                    className="text-red-500 hover:text-red-700 text-sm"
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }
  
  // src/app/api/analyze/route.ts
  import { NextRequest, NextResponse } from 'next/server';
  import { AIAnalysisService } from '@/lib/openai';
  import { CampaignAsset } from '@/lib/types';
  
  export async function POST(request: NextRequest) {
    try {
      const formData = await request.formData();
      const files = formData.getAll('files') as File[];
      
      if (!files || files.length === 0) {
        return NextResponse.json(
          { error: 'No files provided' },
          { status: 400 }
        );
      }
  
      const aiService = new AIAnalysisService();
      const assets: CampaignAsset[] = [];
      
      // Process each file
      for (const file of files) {
        // Create asset object
        const asset: CampaignAsset = {
          id: crypto.randomUUID(),
          type: file.type.startsWith('image/') ? 'image' : 'copy',
          url: '', // Will be set after upload
          filename: file.name,
          size: file.size,
          uploadedAt: new Date()
        };
  
        // Convert file to base64 for OpenAI Vision API (for images)
        if (asset.type === 'image') {
          const buffer = await file.arrayBuffer();
          const base64 = Buffer.from(buffer).toString('base64');
          asset.url = `data:${file.type};base64,${base64}`;
        } else {
          // For text files, read content
          asset.url = await file.text();
        }
  
        // Analyze asset with AI
        try {
          asset.analysis = await aiService.analyzeCampaignAsset(asset);
        } catch (error) {
          console.error(`Analysis failed for ${file.name}:`, error);
          // Continue with other files
        }
  
        assets.push(asset);
      }
  
      // Generate campaign insights
      const insights = await aiService.generateCampaignInsights(assets);
  
      return NextResponse.json({
        success: true,
        assets,
        insights,
        summary: {
          totalAssets: assets.length,
          analyzedAssets: assets.filter(a => a.analysis).length,
          totalInsights: insights.length
        }
      });
  
    } catch (error) {
      console.error('Analysis API error:', error);
      return NextResponse.json(
        { error: 'Analysis failed', details: error instanceof Error ? error.message : 'Unknown error' },
        { status: 500 }
      );
    }
  }
  
  // src/components/dashboard/CampaignDashboard.tsx
  'use client';
  
  import { useState } from 'react';
  import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
  import { Badge } from '@/components/ui/badge';
  import { Button } from '@/components/ui/button';
  import { 
    TrendingUp, 
    Target, 
    Eye, 
    DollarSign, 
    AlertTriangle,
    CheckCircle,
    Clock
  } from 'lucide-react';
  import { Campaign, CampaignInsight, CampaignAsset } from '@/lib/types';
  import FileUpload from '@/components/upload/FileUpload';
  
  interface CampaignDashboardProps {
    campaign?: Campaign;
  }
  
  export default function CampaignDashboard({ campaign }: CampaignDashboardProps) {
    const [assets, setAssets] = useState<CampaignAsset[]>(campaign?.assets || []);
    const [insights, setInsights] = useState<CampaignInsight[]>(campaign?.insights || []);
    const [isAnalyzing, setIsAnalyzing] = useState(false);
  
    const handleFilesUploaded = async (files: File[]) => {
      setIsAnalyzing(true);
      
      try {
        const formData = new FormData();
        files.forEach(file => formData.append('files', file));
        
        const response = await fetch('/api/analyze', {
          method: 'POST',
          body: formData
        });
        
        const result = await response.json();
        
        if (result.success) {
          setAssets(result.assets);
          setInsights(result.insights);
        }
      } catch (error) {
        console.error('Analysis failed:', error);
      } finally {
        setIsAnalyzing(false);
      }
    };
  
    const getInsightIcon = (type: string) => {
      switch (type) {
        case 'optimization': return <TrendingUp className="h-5 w-5" />;
        case 'prediction': return <Eye className="h-5 w-5" />;
        case 'attribution': return <Target className="h-5 w-5" />;
        case 'performance': return <DollarSign className="h-5 w-5" />;
        default: return <CheckCircle className="h-5 w-5" />;
      }
    };
  
    const getImpactColor = (impact: string) => {
      switch (impact) {
        case 'high': return 'bg-red-500';
        case 'medium': return 'bg-yellow-500';
        case 'low': return 'bg-green-500';
        default: return 'bg-gray-500';
      }
    };
  
    return (
      <div className="max-w-7xl mx-auto p-6 space-y-6">
        {/* Header */}
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">
              AI Marketing Attribution Accelerator
            </h1>
            <p className="text-gray-600 mt-1">
              Upload your marketing assets for AI-powered insights and optimization
            </p>
          </div>
          {assets.length > 0 && (
            <Badge variant="outline" className="text-lg px-3 py-1">
              {assets.length} Assets Analyzed
            </Badge>
          )}
        </div>
  
        {/* File Upload Section */}
        {assets.length === 0 && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <TrendingUp className="h-6 w-6" />
                Get Started with Campaign Analysis
              </CardTitle>
            </CardHeader>
            <CardContent>
              <FileUpload onFilesUploaded={handleFilesUploaded} />
            </CardContent>
          </Card>
        )}
  
        {/* Analysis Loading */}
        {isAnalyzing && (
          <Card>
            <CardContent className="flex items-center justify-center p-8">
              <div className="flex items-center gap-3">
                <Clock className="h-6 w-6 animate-spin" />
                <span className="text-lg">Analyzing your marketing assets with AI...</span>
              </div>
            </CardContent>
          </Card>
        )}
  
        {/* Insights Dashboard */}
        {insights.length > 0 && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Executive Summary */}
            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Target className="h-6 w-6" />
                  Executive Summary
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="text-center p-4 bg-blue-50 rounded-lg">
                    <div className="text-2xl font-bold text-blue-600">{assets.length}</div>
                    <div className="text-sm text-blue-800">Assets Analyzed</div>
                  </div>
                  <div className="text-center p-4 bg-green-50 rounded-lg">
                    <div className="text-2xl font-bold text-green-600">{insights.length}</div>
                    <div className="text-sm text-green-800">AI Insights Generated</div>
                  </div>
                  <div className="text-center p-4 bg-purple-50 rounded-lg">
                    <div className="text-2xl font-bold text-purple-600">
                      {insights.filter(i => i.impact === 'high').length}
                    </div>
                    <div className="text-sm text-purple-800">High Impact Opportunities</div>
                  </div>
                </div>
              </CardContent>
            </Card>
  
            {/* AI Insights */}
            <div className="space-y-4">
              <h2 className="text-xl font-semibold">AI-Generated Insights</h2>
              {insights.map((insight, index) => (
                <Card key={insight.id || index}>
                  <CardContent className="p-4">
                    <div className="flex items-start gap-3">
                      <div className={`p-2 rounded-full ${getImpactColor(insight.impact)}`}>
                        {getInsightIcon(insight.type)}
                      </div>
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-2">
                          <h3 className="font-semibold">{insight.title}</h3>
                          <Badge variant="outline" className="text-xs">
                            {insight.confidence}% confidence
                          </Badge>
                        </div>
                        <p className="text-gray-600 text-sm mb-3">{insight.description}</p>
                        <div className="bg-blue-50 p-3 rounded-md">
                          <p className="text-sm font-medium text-blue-800">Recommendation:</p>
                          <p className="text-sm text-blue-700">{insight.recommendation}</p>
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
  
            {/* Asset Performance */}
            <div className="space-y-4">
              <h2 className="text-xl font-semibold">Asset Performance Analysis</h2>
              {assets.map((asset, index) => (
                <Card key={asset.id || index}>
                  <CardContent className="p-4">
                    <div className="flex items-center gap-3 mb-3">
                      <div className="text-lg font-medium">{asset.filename}</div>
                      <Badge variant="outline">{asset.type}</Badge>
                    </div>
                    
                    {asset.analysis && (
                      <div className="space-y-3">
                        {asset.analysis.visualElements && (
                          <div className="grid grid-cols-2 gap-4 text-sm">
                            <div>
                              <span className="font-medium">Brand Compliance:</span>
                              <div className="w-full bg-gray-200 rounded-full h-2 mt-1">
                                <div 
                                  className="bg-blue-600 h-2 rounded-full" 
                                  style={{ width: `${asset.analysis.visualElements.brandCompliance * 100}%` }}
                                ></div>
                              </div>
                            </div>
                            <div>
                              <span className="font-medium">Style:</span>
                              <span className="ml-2 text-gray-600">{asset.analysis.visualElements.style}</span>
                            </div>
                          </div>
                        )}
                        
                        {asset.analysis.textAnalysis && (
                          <div className="grid grid-cols-2 gap-4 text-sm">
                            <div>
                              <span className="font-medium">Engagement Score:</span>
                              <div className="w-full bg-gray-200 rounded-full h-2 mt-1">
                                <div 
                                  className="bg-green-600 h-2 rounded-full" 
                                  style={{ width: `${asset.analysis.textAnalysis.engagement * 100}%` }}
                                ></div>
                              </div>
                            </div>
                            <div>
                              <span className="font-medium">Sentiment:</span>
                              <span className={`ml-2 ${asset.analysis.textAnalysis.sentiment > 0 ? 'text-green-600' : 'text-red-600'}`}>
                                {asset.analysis.textAnalysis.sentiment > 0 ? 'Positive' : 'Negative'}
                              </span>
                            </div>
                          </div>
                        )}
                        
                        {asset.analysis.performancePrediction && (
                          <div className="bg-gray-50 p-3 rounded-md">
                            <div className="text-sm font-medium mb-2">Performance Predictions:</div>
                            <div className="text-xs text-gray-600">
                              Expected CTR: {(asset.analysis.performancePrediction.expectedCTR * 100).toFixed(2)}%
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        )}
  
        {/* Add More Assets */}
        {assets.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle>Add More Assets</CardTitle>
            </CardHeader>
            <CardContent>
              <FileUpload onFilesUploaded={handleFilesUploaded} />
            </CardContent>
          </Card>
        )}
      </div>
    );
  }
  
  // src/app/page.tsx
  import CampaignDashboard from '@/components/dashboard/CampaignDashboard';
  
  export default function Home() {
    return (
      <main className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-purple-50">
        <CampaignDashboard />
      </main>
    );
  }
  
  // src/lib/utils.ts
  import { type ClassValue, clsx } from "clsx"
  import { twMerge } from "tailwind-merge"
  
  export function cn(...inputs: ClassValue[]) {
    return twMerge(clsx(inputs))
  }
  
  export function formatFileSize(bytes: number): string {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  }
  
  export function getFileType(filename: string): 'image' | 'video' | 'copy' | 'data' {
    const ext = filename.toLowerCase().split('.').pop();
    
    if (['jpg', 'jpeg', 'png', 'gif', 'webp', 'svg'].includes(ext || '')) {
      return 'image';
    }
    if (['mp4', 'mov', 'avi', 'webm'].includes(ext || '')) {
      return 'video';
    }
    if (['csv', 'xlsx', 'xls', 'json'].includes(ext || '')) {
      return 'data';
    }
    return 'copy';
  }
  
  // package.json dependencies to add
  /*
  {
    "dependencies": {
      "@radix-ui/react-dialog": "^1.0.5",
      "@radix-ui/react-dropdown-menu": "^2.0.6",
      "@radix-ui/react-slot": "^1.0.2",
      "class-variance-authority": "^0.7.0",
      "clsx": "^2.0.0",
      "framer-motion": "^10.16.5",
      "lucide-react": "^0.294.0",
      "next": "14.0.4",
      "next-auth": "^4.24.5",
      "openai": "^4.20.1",
      "pinecone-database": "^1.1.2",
      "react": "^18.2.0",
      "react-dom": "^18.2.0",
      "react-dropzone": "^14.2.3",
      "recharts": "^2.8.0",
      "tailwind-merge": "^2.1.0",
      "tailwindcss-animate": "^1.0.7"
    },
    "devDependencies": {
      "@types/node": "^20.10.5",
      "@types/react": "^18.2.45",
      "@types/react-dom": "^18.2.18",
      "autoprefixer": "^10.4.16",
      "eslint": "^8.56.0",
      "eslint-config-next": "14.0.4",
      "postcss": "^8.4.32",
      "tailwindcss": "^3.3.6",
      "typescript": "^5.3.3"
    }
  }
  */