import { useCallback, useEffect, useRef, useState } from "react";
import {
  Accordion, AccordionDetails, AccordionSummary, Alert, Box, Button, Card, CardContent, Checkbox, Chip, CircularProgress, IconButton, LinearProgress,
  Stack, TextField, Tooltip, Typography,
} from "@mui/material";
import AppShell from "../components/AppShell";
import Section from "../components/Section";
import Toast from "../components/Toast";
import type { ToastState } from "../components/Toast";
import {
  askQuestion, deleteConversation, deleteDocument, getConversation, listConversations, listDocuments, retryDocument, uploadDocument,
} from "../services/learningService";
import { apiError } from "../api/api";
import type { ChatMessage, ConversationSummary, LearningDocument, SourceRef } from "../types";

const statusChip = (d: LearningDocument) =>
  d.status === "ready" ? <Chip size="small" color="success" label={`Ready · ${d.chunkCount} chunks`} />
  : d.status === "processing" ? <Chip size="small" color="primary" label="Processing…" />
  : <Chip size="small" color="error" label="Failed" />;

const Sources = ({ sources }: { sources: SourceRef[] }) => {
  if (sources.length === 0) return null;
  const cited = sources.filter((s) => s.cited);
  const shown = cited.length > 0 ? cited : sources;
  return (
    <Accordion disableGutters variant="outlined" sx={{ mt: 1.5, "&:before": { display: "none" }, bgcolor: "#fafbff" }}>
      <AccordionSummary sx={{ minHeight: 36, "& .MuiAccordionSummary-content": { my: 0.5 } }}>
        <Stack direction="row" useFlexGap spacing={0.75} sx={{ flexWrap: "wrap", alignItems: "center" }}>
          <Typography variant="caption" sx={{ fontWeight: 700 }}>Sources</Typography>
          {shown.map((s) => (
            <Chip key={s.chunkId} size="small" variant={s.cited ? "filled" : "outlined"} color="primary" label={`[${s.citation}] ${s.documentName}${s.page !== null ? ` · p.${s.page}` : ""}`} />
          ))}
        </Stack>
      </AccordionSummary>
      <AccordionDetails>
        <Stack spacing={1.25}>
          {sources.map((s) => (
            <Box key={s.chunkId}>
              <Typography variant="caption" sx={{ fontWeight: 700 }}>
                [{s.citation}] {s.documentName}{s.page !== null ? `, page ${s.page}` : ""} · relevance {Math.round(s.similarity * 100)}%{s.cited ? "" : " · retrieved, not cited"}
              </Typography>
              <Typography variant="body2" color="text.secondary" className="answer-text">{s.snippet}</Typography>
            </Box>
          ))}
        </Stack>
      </AccordionDetails>
    </Accordion>
  );
};

const LearningPage = () => {
  const fileRef = useRef<HTMLInputElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  const [docs, setDocs] = useState<LearningDocument[]>([]);
  const [docsLoading, setDocsLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [selected, setSelected] = useState<number[]>([]);
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [conversationId, setConversationId] = useState<number | undefined>();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [chatError, setChatError] = useState("");
  const [toast, setToast] = useState<ToastState | null>(null);

  const [docsKey, setDocsKey] = useState(0);
  const [convKey, setConvKey] = useState(0);
  const refreshDocs = useCallback(() => setDocsKey((k) => k + 1), []);
  const refreshConversations = useCallback(() => setConvKey((k) => k + 1), []);

  useEffect(() => {
    let active = true;
    listDocuments()
      .then((d) => {
        if (!active) return;
        setDocs(d);
        setDocsLoading(false);
      })
      .catch((e) => {
        if (!active) return;
        setToast({ severity: "error", message: apiError(e, "Could not load documents.").message });
        setDocsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [docsKey]);

  useEffect(() => {
    let active = true;
    listConversations()
      .then((c) => active && setConversations(c))
      .catch(() => undefined); // non-critical
    return () => {
      active = false;
    };
  }, [convKey]);

  // poll while any document is still being processed
  const anyProcessing = docs.some((d) => d.status === "processing");
  useEffect(() => {
    if (!anyProcessing) return;
    const t = setInterval(refreshDocs, 2000);
    return () => clearInterval(t);
  }, [anyProcessing, refreshDocs]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, sending]);

  const handleUpload = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploading(true);
    for (const file of Array.from(files)) {
      try {
        await uploadDocument(file);
      } catch (e) {
        setToast({ severity: "error", message: `${file.name}: ${apiError(e, "Upload failed.").message}` });
      }
    }
    setUploading(false);
    if (fileRef.current) fileRef.current.value = "";
    refreshDocs();
  };

  const handleDelete = async (d: LearningDocument) => {
    try {
      await deleteDocument(d.id);
      setSelected((s) => s.filter((x) => x !== d.id));
      refreshDocs();
    } catch (e) {
      setToast({ severity: "error", message: apiError(e, "Could not delete the document.").message });
    }
  };

  const handleRetry = async (d: LearningDocument) => {
    try {
      await retryDocument(d.id);
      refreshDocs();
    } catch (e) {
      setToast({ severity: "error", message: apiError(e).message });
    }
  };

  const toggle = (id: number) => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));

  const send = async () => {
    const question = input.trim();
    if (!question || sending) return;
    setChatError("");
    setSending(true);
    setMessages((m) => [...m, { role: "user", content: question }]);
    setInput("");
    try {
      const ready = selected.filter((id) => docs.some((d) => d.id === id && d.status === "ready"));
      const r = await askQuestion(question, conversationId, ready.length > 0 ? ready : undefined);
      setConversationId(r.conversationId);
      setMessages((m) => [...m, { role: "assistant", content: r.answer, sources: r.sources, grounded: r.grounded }]);
      refreshConversations();
    } catch (e) {
      setMessages((m) => m.slice(0, -1)); // drop the optimistic message; nothing was saved server-side
      setInput(question);
      setChatError(apiError(e, "Could not get an answer.").message);
    } finally {
      setSending(false);
    }
  };

  const openConversation = async (id: number) => {
    try {
      const c = await getConversation(id);
      setConversationId(c.id);
      setMessages(c.messages);
      setChatError("");
    } catch (e) {
      setToast({ severity: "error", message: apiError(e).message });
    }
  };

  const newChat = () => {
    setConversationId(undefined);
    setMessages([]);
    setChatError("");
  };

  const removeConversation = async (id: number) => {
    try {
      await deleteConversation(id);
      if (id === conversationId) newChat();
      refreshConversations();
    } catch (e) {
      setToast({ severity: "error", message: apiError(e).message });
    }
  };

  const readyCount = docs.filter((d) => d.status === "ready").length;

  return (
    <AppShell maxWidth="xl">
      <Typography variant="h4" sx={{ mb: 0.5 }}>Learning assistant</Typography>
      <Typography color="text.secondary" sx={{ mb: 3 }}>Upload your study material and ask questions. Answers come only from your documents, with sources.</Typography>

      <Box sx={{ display: "grid", gridTemplateColumns: { xs: "minmax(0, 1fr)", md: "360px minmax(0, 1fr)" }, gap: 2, alignItems: "start" }}>
        <Stack spacing={2} sx={{ minWidth: 0 }}>
          <Section
            title="Documents"
            subtitle="PDF, DOCX or TXT · up to 15 MB"
            action={<Button size="small" variant="contained" onClick={() => fileRef.current?.click()} disabled={uploading}>{uploading ? "Uploading…" : "Upload"}</Button>}
          >
            <input ref={fileRef} type="file" hidden multiple accept=".pdf,.docx,.txt" onChange={(e) => void handleUpload(e.target.files)} />
            {uploading && <LinearProgress sx={{ mb: 1.5 }} />}
            {docsLoading ? <CircularProgress size={24} /> : docs.length === 0 ? (
              <Typography variant="body2" color="text.secondary">No documents yet. Upload lecture notes, a textbook chapter or documentation to get started.</Typography>
            ) : (
              <Stack spacing={1}>
                {readyCount > 0 && <Typography variant="caption" color="text.secondary">{selected.length === 0 ? "Searching all ready documents. Tick some to limit the search." : `Searching ${selected.length} selected document(s).`}</Typography>}
                {docs.map((d) => (
                  <Card key={d.id}>
                    <CardContent sx={{ py: 1, px: 1.5, "&:last-child": { pb: 1 }, display: "flex", gap: 1, alignItems: "center" }}>
                      <Checkbox size="small" checked={selected.includes(d.id)} disabled={d.status !== "ready"} onChange={() => toggle(d.id)} />
                      <Box sx={{ flexGrow: 1, minWidth: 0 }}>
                        <Tooltip title={d.name}><Typography noWrap sx={{ fontWeight: 600, fontSize: 14 }}>{d.name}</Typography></Tooltip>
                        <Stack direction="row" spacing={0.75} sx={{ alignItems: "center", flexWrap: "wrap" }} useFlexGap>
                          {statusChip(d)}
                          {d.pageCount ? <Typography variant="caption" color="text.secondary">{d.pageCount} pages</Typography> : null}
                        </Stack>
                        {d.status === "failed" && d.error && <Typography variant="caption" color="error">{d.error}</Typography>}
                      </Box>
                      {d.status === "failed" && <Button size="small" onClick={() => void handleRetry(d)}>Retry</Button>}
                      <IconButton size="small" aria-label={`delete ${d.name}`} onClick={() => void handleDelete(d)} disabled={d.status === "processing"}>✕</IconButton>
                    </CardContent>
                  </Card>
                ))}
              </Stack>
            )}
          </Section>

          <Section title="Conversations" action={<Button size="small" onClick={newChat}>New chat</Button>}>
            {conversations.length === 0 ? <Typography variant="body2" color="text.secondary">Your past questions will appear here.</Typography> : (
              <Stack spacing={0.5}>
                {conversations.slice(0, 12).map((c) => (
                  <Stack key={c.id} direction="row" sx={{ alignItems: "center" }}>
                    <Button size="small" color={c.id === conversationId ? "primary" : "inherit"} onClick={() => void openConversation(c.id)} sx={{ justifyContent: "flex-start", flexGrow: 1, minWidth: 0, overflow: "hidden", textAlign: "left", bgcolor: c.id === conversationId ? "rgba(79,70,229,0.08)" : undefined }}>
                      <Typography noWrap sx={{ fontSize: 14 }}>{c.title}</Typography>
                    </Button>
                    <IconButton size="small" aria-label="delete conversation" onClick={() => void removeConversation(c.id)}>✕</IconButton>
                  </Stack>
                ))}
              </Stack>
            )}
          </Section>
        </Stack>

        <Card sx={{ display: "flex", flexDirection: "column", minHeight: { xs: 480, md: "calc(100vh - 220px)" } }}>
          <Box sx={{ flexGrow: 1, overflowY: "auto", p: { xs: 2, sm: 3 }, maxHeight: { md: "calc(100vh - 340px)" } }}>
            {messages.length === 0 ? (
              <Box sx={{ textAlign: "center", color: "text.secondary", py: 6 }}>
                <Typography variant="h6" color="text.primary">Ask anything about your material</Typography>
                <Typography variant="body2" sx={{ mb: 2 }}>
                  {readyCount === 0 ? "Upload a document first, then wait for it to show \"Ready\"." : `${readyCount} document${readyCount === 1 ? "" : "s"} ready. Try one of these:`}
                </Typography>
                {readyCount > 0 && (
                  <Stack direction="row" useFlexGap spacing={1} sx={{ justifyContent: "center", flexWrap: "wrap" }}>
                    {["Summarise the key ideas", "Explain the main concepts simply", "What are the most important definitions?"].map((q) => (
                      <Chip key={q} label={q} onClick={() => setInput(q)} variant="outlined" />
                    ))}
                  </Stack>
                )}
              </Box>
            ) : (
              <Stack spacing={2}>
                {messages.map((m, i) => (
                  <Box key={m.id ?? `${i}-${m.role}`} sx={{ alignSelf: m.role === "user" ? "flex-end" : "flex-start", maxWidth: { xs: "100%", sm: "85%" }, width: m.role === "assistant" ? "100%" : undefined }}>
                    <Box sx={{ p: 1.75, borderRadius: 3, bgcolor: m.role === "user" ? "primary.main" : "#f4f5fb", color: m.role === "user" ? "#fff" : "text.primary" }}>
                      <Typography className="answer-text" variant="body2">{m.content}</Typography>
                      {m.role === "assistant" && m.grounded === false && <Chip size="small" color="warning" variant="outlined" label="Not found in your material" sx={{ mt: 1 }} />}
                    </Box>
                    {m.role === "assistant" && m.sources && <Sources sources={m.sources} />}
                  </Box>
                ))}
                {sending && (
                  <Stack direction="row" spacing={1} sx={{ alignItems: "center", color: "text.secondary" }}>
                    <CircularProgress size={16} /><Typography variant="body2">Searching your documents and writing an answer…</Typography>
                  </Stack>
                )}
                <div ref={bottomRef} />
              </Stack>
            )}
          </Box>
          <Box sx={{ borderTop: "1px solid #e5e7ef", p: 2 }}>
            {chatError && <Alert severity="error" sx={{ mb: 1.5 }} onClose={() => setChatError("")}>{chatError}</Alert>}
            <Stack direction="row" spacing={1.5}>
              <TextField
                placeholder={readyCount === 0 ? "Upload a document to start asking questions" : "Ask a question about your documents…"}
                value={input}
                onChange={(e) => setInput(e.target.value.slice(0, 2000))}
                onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void send(); } }}
                multiline maxRows={5}
                disabled={sending}
              />
              <Button variant="contained" onClick={() => void send()} disabled={sending || !input.trim()} sx={{ minWidth: 90 }}>Ask</Button>
            </Stack>
          </Box>
        </Card>
      </Box>
      <Toast toast={toast} onClose={() => setToast(null)} />
    </AppShell>
  );
};

export default LearningPage;
