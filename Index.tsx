import { useState, useRef } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { useQuery } from "@tanstack/react-query";
import { Loader2, Copy, Download, RefreshCw, ImagePlus, X, Share2 } from "lucide-react";
import { Textarea } from "@/components/ui/textarea";
import Navbar from "@/components/Navbar";
import { knttLessons } from "@/data/knttLessons";

const Index = () => {
  const { user } = useAuth();
  const { toast } = useToast();
  const [subject, setSubject] = useState("Math");
  const [grade, setGrade] = useState("1");
  const [topic, setTopic] = useState("");
  const [numQuestions, setNumQuestions] = useState("10");
  const [lessonContent, setLessonContent] = useState("");
  const [uploadedImages, setUploadedImages] = useState<string[]>([]);
  const [generatedExam, setGeneratedExam] = useState("");
  const [loading, setLoading] = useState(false);
  const [shareLink, setShareLink] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);

  const { data: monthlyCount = 0, refetch: refetchCount } = useQuery({
    queryKey: ["exam-count", user?.id],
    queryFn: async () => {
      const startOfMonth = new Date();
      startOfMonth.setDate(1);
      startOfMonth.setHours(0, 0, 0, 0);
      const { count } = await supabase
        .from("exams")
        .select("*", { count: "exact", head: true })
        .eq("user_id", user!.id)
        .gte("created_at", startOfMonth.toISOString());
      return count || 0;
    },
    enabled: !!user,
  });

  const remaining = Math.max(0, 5 - monthlyCount);

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files) return;
    Array.from(files).forEach((file) => {
      if (file.size > 5 * 1024 * 1024) {
        toast({ title: "Ảnh quá lớn", description: "Tối đa 5MB mỗi ảnh", variant: "destructive" });
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        setUploadedImages((prev) => [...prev, reader.result as string]);
      };
      reader.readAsDataURL(file);
    });
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const removeImage = (index: number) => {
    setUploadedImages((prev) => prev.filter((_, i) => i !== index));
  };

  const handleGenerate = async () => {
    if (!topic.trim()) {
      toast({ title: "Please enter a topic", variant: "destructive" });
      return;
    }
    if (remaining <= 0) {
      toast({
        title: "Monthly limit reached",
        description: "You have reached the free monthly limit. Upgrade for unlimited exams.",
        variant: "destructive",
      });
      return;
    }

    setLoading(true);
    setGeneratedExam("");
    setShareLink("");

    try {
      const { data, error } = await supabase.functions.invoke("generate-exam", {
        body: { subject, grade: parseInt(grade), topic, count: parseInt(numQuestions), lessonContent, images: uploadedImages },
      });

      if (error) throw error;
      if (data.error) throw new Error(data.error);

      const exam = data.exam;
      setGeneratedExam(exam);

      // Generate share code
      const shareCode = Math.random().toString(36).substring(2, 10);

      // Save to database with share code
      await supabase.from("exams").insert({
        user_id: user!.id,
        subject,
        grade: parseInt(grade),
        topic,
        number_of_questions: parseInt(numQuestions),
        generated_exam: exam,
        share_code: shareCode,
      });

      setShareLink(`${window.location.origin}/quiz/${shareCode}`);
      refetchCount();
    } catch (error: any) {
      toast({
        title: "Error generating exam",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(generatedExam);
    toast({ title: "Exam copied to clipboard!" });
  };

  const handleDownloadPDF = () => {
    const printWindow = window.open("", "_blank");
    if (printWindow) {
      printWindow.document.write(`
        <html><head><title>Math Exam</title>
        <style>body{font-family:Arial,sans-serif;padding:40px;line-height:1.8;white-space:pre-wrap;}</style>
        </head><body>${generatedExam.replace(/\n/g, "<br>")}</body></html>
      `);
      printWindow.document.close();
      printWindow.print();
    }
  };

  return (
    <div className="min-h-screen bg-secondary/30">
      <Navbar />
      <div className="container mx-auto max-w-3xl px-4 py-8">
        <div className="mb-6 text-center">
          <h1 className="text-3xl font-bold text-foreground">AI Math Exam Generator</h1>
          <p className="mt-1 text-muted-foreground">Generate math exams for your students in seconds</p>
          <p className="mt-2 text-sm font-medium text-primary">
            {remaining} free exam{remaining !== 1 ? "s" : ""} remaining this month
          </p>
        </div>

        <Card className="mb-6">
          <CardHeader>
            <CardTitle>Create New Exam</CardTitle>
            <CardDescription>Fill in the details and click Generate</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label>Subject</Label>
                <Select value={subject} onValueChange={setSubject}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Math">Math</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Grade</Label>
                <Select value={grade} onValueChange={setGrade}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {[1, 2, 3, 4, 5].map((g) => (
                      <SelectItem key={g} value={String(g)}>Grade {g}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-2">
              <Label>Bài học (sách Kết nối tri thức)</Label>
              <Select
                value=""
                onValueChange={(val) => {
                  if (val) setTopic(val);
                }}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Chọn bài học hoặc nhập chủ đề bên dưới..." />
                </SelectTrigger>
                <SelectContent>
                  {(knttLessons[parseInt(grade)] || []).map((lesson) => (
                    <SelectItem key={lesson} value={lesson}>{lesson}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Chủ đề (Topic)</Label>
              <Input
                placeholder="VD: Phép cộng trong phạm vi 20, Phân số, Tỉ số phần trăm..."
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label>Number of Questions</Label>
              <Select value={numQuestions} onValueChange={setNumQuestions}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {[5, 10, 15, 20].map((n) => (
                    <SelectItem key={n} value={String(n)}>{n} questions</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Nội dung bài học / Sách giáo khoa (tuỳ chọn)</Label>
              <Textarea
                placeholder="Dán nội dung bài học từ sách Kết nối tri thức, ghi chú bài giảng, hoặc tài liệu học tập vào đây..."
                value={lessonContent}
                onChange={(e) => setLessonContent(e.target.value)}
                className="min-h-[120px]"
              />
              <p className="text-xs text-muted-foreground">
                Dán nội dung bài học hoặc tải ảnh trang sách để AI tạo đề dựa trên nội dung cụ thể. 30% câu hỏi sẽ là tự luận.
              </p>
            </div>
            <div className="space-y-2">
              <Label>Ảnh trang sách giáo khoa (tuỳ chọn)</Label>
              <div className="flex flex-wrap gap-3">
                {uploadedImages.map((img, i) => (
                  <div key={i} className="relative group w-24 h-24 rounded-lg overflow-hidden border border-border">
                    <img src={img} alt={`Page ${i + 1}`} className="w-full h-full object-cover" />
                    <button
                      type="button"
                      onClick={() => removeImage(i)}
                      className="absolute top-1 right-1 bg-destructive text-destructive-foreground rounded-full p-0.5 opacity-0 group-hover:opacity-100 transition-opacity"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="w-24 h-24 rounded-lg border-2 border-dashed border-muted-foreground/30 flex flex-col items-center justify-center gap-1 text-muted-foreground hover:border-primary hover:text-primary transition-colors"
                >
                  <ImagePlus className="h-6 w-6" />
                  <span className="text-xs">Thêm ảnh</span>
                </button>
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                multiple
                onChange={handleImageUpload}
                className="hidden"
              />
              <p className="text-xs text-muted-foreground">
                Chụp hoặc tải ảnh trang sách Kết nối tri thức. AI sẽ đọc nội dung từ ảnh để tạo đề.
              </p>
            </div>
            <Button onClick={handleGenerate} disabled={loading} className="w-full" size="lg">
              {loading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Generating Exam...
                </>
              ) : (
                "Generate Exam"
              )}
            </Button>
          </CardContent>
        </Card>

        {generatedExam && (
          <Card>
            <CardHeader>
              <CardTitle>Generated Exam</CardTitle>
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" size="sm" onClick={handleCopy}>
                  <Copy className="mr-1 h-4 w-4" /> Copy
                </Button>
                <Button variant="outline" size="sm" onClick={handleDownloadPDF}>
                  <Download className="mr-1 h-4 w-4" /> Download PDF
                </Button>
                <Button variant="outline" size="sm" onClick={() => { navigator.clipboard.writeText(shareLink); toast({ title: "Đã sao chép link chia sẻ!" }); }}>
                  <Share2 className="mr-1 h-4 w-4" /> Chia sẻ cho học sinh
                </Button>
                <Button variant="outline" size="sm" onClick={() => { setGeneratedExam(""); setShareLink(""); }}>
                  <RefreshCw className="mr-1 h-4 w-4" /> Tạo đề mới
                </Button>
              </div>
              {shareLink && (
                <div className="mt-2 rounded-md bg-secondary p-2">
                  <p className="text-xs text-muted-foreground">Link cho học sinh làm bài:</p>
                  <a href={shareLink} target="_blank" rel="noopener noreferrer" className="text-sm font-medium text-primary break-all hover:underline">
                    {shareLink}
                  </a>
                </div>
              )}
            </CardHeader>
            <CardContent>
              <pre className="whitespace-pre-wrap rounded-lg bg-secondary p-4 text-sm leading-relaxed">
                {generatedExam}
              </pre>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
};

export default Index;
