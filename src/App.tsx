import { useCallback, useEffect, useMemo, useState } from 'react';
import { db, type Reel } from './database/db';
import {
  analyzeReel,
  generateEmbedding,
  expandSearchEmbedding,
  askYourReels,
} from './services/aiService';

type Filter = 'All Reels' | 'Favorites';
type AppView = 'library' | 'insights' | 'chat';

function getCategory(caption: string): string {
  const text = caption.toLowerCase();

  if (/java|spring boot|programming|coding|developer|javascript|python|sql/.test(text)) {
    return 'Coding';
  }

  if (/technology|tech|ai |artificial intelligence|computer|software|linux/.test(text)) {
    return 'Technology';
  }

  if (/motivation|success|discipline|mindset|inspiration|growth/.test(text)) {
    return 'Motivation';
  }

  if (/fitness|gym|workout|health/.test(text)) {
    return 'Fitness';
  }

  return 'Other';
}

function getReelCategories(reel: Reel): string[] {
  if (reel.aiCategories && reel.aiCategories.length > 0) {
    return reel.aiCategories;
  }

  return [getCategory(reel.caption)];
}

function buildEmbeddingText(
  caption: string,
  summary: string,
  tags: string[]
): string {
  return [
    caption,
    summary,
    tags.join(', '),
  ]
    .filter(Boolean)
    .join('\n');
}

function cosineSimilarity(first: number[], second: number[]): number {
  if (!first.length || first.length !== second.length) {
    return -1;
  }

  let dotProduct = 0;
  let firstMagnitude = 0;
  let secondMagnitude = 0;

  for (let i = 0; i < first.length; i++) {
    dotProduct += first[i] * second[i];
    firstMagnitude += first[i] * first[i];
    secondMagnitude += second[i] * second[i];
  }

  if (firstMagnitude === 0 || secondMagnitude === 0) {
    return -1;
  }

  return dotProduct / (Math.sqrt(firstMagnitude) * Math.sqrt(secondMagnitude));
}

function App() {
  const [reels, setReels] = useState<Reel[]>([]);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<Filter>('All Reels');
  const [category, setCategory] = useState('All');
  const [loading, setLoading] = useState(true);
  const [analyzingUrls, setAnalyzingUrls] = useState<Set<string>>(
    new Set()
  );
  const [generatingEmbeddings, setGeneratingEmbeddings] = useState(false);
  const [semanticSearching, setSemanticSearching] = useState(false);
  const [semanticSearchActive, setSemanticSearchActive] = useState(false);
  const [semanticScores, setSemanticScores] = useState<Record<string, number>>({});
  const [semanticSearchMessage, setSemanticSearchMessage] = useState('');
  const [activeView, setActiveView] = useState<AppView>('insights');
  const [chatQuestion, setChatQuestion] = useState('');
  const [chatAnswer, setChatAnswer] = useState('');
  const [chatSources, setChatSources] = useState<Reel[]>([]);
  const [chatLoading, setChatLoading] = useState(false);
  const [chatError, setChatError] = useState('');
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');

  const loadReels = useCallback(async () => {
    try {
      setLoading(true);

      const data = await db.reels
        .orderBy('savedAt')
        .reverse()
        .toArray();

      setReels(data);
    } catch (error) {
      console.error('Unable to load Reels:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  const processPendingReels = useCallback(async () => {
    const pendingReels = await db.reels
      .where('aiStatus')
      .equals('pending')
      .toArray();

    for (const reel of pendingReels) {
      if (!reel.caption.trim()) {
        continue;
      }

      try {
        const result = await analyzeReel(reel.caption);

        let embedding: number[] | undefined;

        try {
          const embeddingText = buildEmbeddingText(
            reel.caption,
            result.summary,
            result.tags
          );

          embedding = await generateEmbedding(embeddingText);
        } catch (embeddingError) {
          console.error(
            '[ReelVault] Embedding generation failed:',
            embeddingError
          );
        }

        await db.reels.update(reel.url, {
          aiCategories: result.categories,
          aiTags: result.tags,
          aiSummary: result.summary,
          aiConfidence: result.confidence,
          aiAnalyzedAt: new Date(),
          aiStatus: 'completed',
          ...(embedding ? { embedding } : {}),
        });

        console.log(
          `[ReelVault] AI analysis completed: ${reel.url}`
        );
      } catch (error) {
        console.error(
          '[ReelVault] Automatic AI analysis failed:',
          error
        );

        await db.reels.update(reel.url, {
          aiStatus: 'failed',
        });
      }

      // Wait 5 seconds before processing the next Reel.
      await new Promise((resolve) => setTimeout(resolve, 5000));
    }

    await loadReels();
  }, [loadReels]);

  useEffect(() => {
    const initializeDashboard = async () => {
      await loadReels();
      await processPendingReels();
    };

    void initializeDashboard();
  }, [loadReels, processPendingReels]);

  const categories = useMemo(() => {
    const allCategories = reels.flatMap((reel) =>
      getReelCategories(reel)
    );

    return ['All', ...Array.from(new Set(allCategories)).sort()];
  }, [reels]);

  const filteredReels = useMemo(() => {
    const query = search.toLowerCase().trim();

    const matchingReels = reels.filter((reel) => {
      const matchesFilter =
        filter === 'All Reels' || reel.isFavorite === true;

      const matchesCategory =
        category === 'All' ||
        getReelCategories(reel).includes(category);

      if (semanticSearchActive) {
        const similarity = semanticScores[reel.url] ?? -1;

        return (
          matchesFilter &&
          matchesCategory &&
          Boolean(reel.embedding?.length) &&
          similarity >= 0.55
        );
      }

      const searchableText = [
        reel.caption,
        reel.url,
        reel.aiSummary || '',
        ...(reel.aiCategories || []),
        ...(reel.aiTags || []),
      ]
        .join(' ')
        .toLowerCase();

      const matchesSearch =
        !query || searchableText.includes(query);

      return matchesFilter && matchesCategory && matchesSearch;
    });

    if (!semanticSearchActive) {
      return matchingReels;
    }

    return matchingReels
      .sort(
        (first, second) =>
          (semanticScores[second.url] ?? -1) -
          (semanticScores[first.url] ?? -1)
      )
      .slice(0, 5);
  }, [
    reels,
    filter,
    category,
    search,
    semanticSearchActive,
    semanticScores,
  ]);

  async function handleSemanticSearch() {
    const query = search.trim();

    if (!query) {
      setSemanticSearchMessage('Enter a search phrase first.');
      return;
    }

    setSemanticSearching(true);
    setSemanticSearchMessage('');

    try {
      // Gemini rewrites the user's query into related search phrases,
      // then the backend creates one embedding from the expanded intent.
      const searchResult = await expandSearchEmbedding(query);
      const scores: Record<string, number> = {};

      for (const reel of reels) {
        if (reel.embedding?.length) {
          scores[reel.url] = cosineSimilarity(
            searchResult.embedding,
            reel.embedding
          );
        }
      }

      const matchingEmbeddingCount = Object.keys(scores).length;

      if (matchingEmbeddingCount === 0) {
        setSemanticSearchActive(false);
        setSemanticSearchMessage(
          'No Reel embeddings are available yet. Analyze Reels and generate their embeddings first.'
        );
        return;
      }

      const relevantResultCount = Object.values(scores).filter(
        (score) => score >= 0.55
      ).length;

      setSemanticScores(scores);
      setSemanticSearchActive(true);

      const expansionText = searchResult.expandedQueries.join(' • ');

      if (relevantResultCount === 0) {
        setSemanticSearchMessage(
          `No sufficiently relevant Reels found. Search understood as: ${expansionText}`
        );
      } else {
        setSemanticSearchMessage(
          `Found ${Math.min(relevantResultCount, 5)} relevant Reels. Search expanded to: ${expansionText}`
        );
      }
    } catch (error) {
      console.error('[ReelVault] Semantic search failed:', error);
      setSemanticSearchActive(false);
      setSemanticSearchMessage(
        'Semantic search failed. Check that the ReelVault AI service is running and restart it if you just updated the backend.'
      );
    } finally {
      setSemanticSearching(false);
    }
  }

  function handleKeywordSearch() {
    setSemanticSearchActive(false);
    setSemanticSearchMessage('');
    setSemanticScores({});
  }

  async function handleAskYourReels() {
    const question = chatQuestion.trim();

    if (!question) {
      setChatError('Enter a question about your saved Reels.');
      return;
    }

    const reelsWithEmbeddings = reels.filter(
      (reel) => reel.embedding && reel.embedding.length > 0
    );

    if (reelsWithEmbeddings.length === 0) {
      setChatError(
        'No Reel embeddings are available yet. Analyze your Reels and generate embeddings first.'
      );
      return;
    }

    setChatLoading(true);
    setChatError('');
    setChatAnswer('');
    setChatSources([]);

    try {
      const queryEmbedding = await generateEmbedding(question);

      const rankedReels = reelsWithEmbeddings
        .map((reel) => ({
          reel,
          score: cosineSimilarity(queryEmbedding, reel.embedding || []),
        }))
        .sort((first, second) => second.score - first.score)
        .filter((item) => item.score >= 0.35)
        .slice(0, 5);

      if (rankedReels.length === 0) {
        setChatAnswer(
          "I couldn't find saved Reels that are relevant enough to answer that question. Try asking in a different way."
        );
        return;
      }

      const context = rankedReels.map(({ reel }) => ({
        url: reel.url,
        caption: reel.caption,
        summary: reel.aiSummary || '',
        categories: reel.aiCategories || [],
        tags: reel.aiTags || [],
      }));

      const result = await askYourReels(question, context);

      setChatAnswer(result.answer);
      setChatSources(rankedReels.map(({ reel }) => reel));
    } catch (error) {
      console.error('[ReelVault] Ask Your Reels failed:', error);
      setChatError(
        'Unable to answer right now. Make sure the Python AI service is running and try again.'
      );
    } finally {
      setChatLoading(false);
    }
  }

  async function toggleFavorite(reel: Reel) {
    await db.reels.update(reel.url, {
      isFavorite: !reel.isFavorite,
    });

    await loadReels();
  }

  async function handleAnalyzeReel(reel: Reel) {
    if (!reel.caption.trim()) {
      alert('This Reel does not have a caption to analyze.');
      return;
    }

    setAnalyzingUrls((previous) => {
      const updated = new Set(previous);
      updated.add(reel.url);
      return updated;
    });

    try {
      const result = await analyzeReel(reel.caption);

      let embedding: number[] | undefined;

      try {
        const embeddingText = buildEmbeddingText(
          reel.caption,
          result.summary,
          result.tags
        );

        embedding = await generateEmbedding(embeddingText);
      } catch (embeddingError) {
        console.error(
          '[ReelVault] Embedding generation failed:',
          embeddingError
        );
      }

      await db.reels.update(reel.url, {
        aiCategories: result.categories,
        aiTags: result.tags,
        aiSummary: result.summary,
        aiConfidence: result.confidence,
        aiAnalyzedAt: new Date(),
        aiStatus: 'completed',
        ...(embedding ? { embedding } : {}),
      });

      await loadReels();
    } catch (error) {
      console.error('AI analysis failed:', error);

      await db.reels.update(reel.url, {
        aiStatus: 'failed',
      });

      await loadReels();
    } finally {
      setAnalyzingUrls((previous) => {
        const updated = new Set(previous);
        updated.delete(reel.url);
        return updated;
      });
    }
  }

  async function handleGenerateMissingEmbeddings() {
    if (generatingEmbeddings) {
      return;
    }

    setGeneratingEmbeddings(true);

    let successCount = 0;
    let failedCount = 0;

    try {
      const allReels = await db.reels.toArray();

      const reelsToProcess = allReels.filter(
        (reel) =>
          reel.aiStatus === 'completed' &&
          !reel.embedding?.length &&
          Boolean(reel.caption.trim() || reel.aiSummary?.trim())
      );

      console.log(
        `[ReelVault] Generating embeddings for ${reelsToProcess.length} Reels`
      );

      for (let i = 0; i < reelsToProcess.length; i++) {
        const reel = reelsToProcess[i];

        try {
          const embeddingText = buildEmbeddingText(
            reel.caption,
            reel.aiSummary || '',
            reel.aiTags || []
          );

          const embedding = await generateEmbedding(embeddingText);

          await db.reels.update(reel.url, { embedding });

          successCount++;

          console.log(
            `[ReelVault] Embedding generated: ${successCount}/${reelsToProcess.length}`
          );
        } catch (error) {
          failedCount++;

          console.error(
            `[ReelVault] Embedding failed for ${reel.url}:`,
            error
          );
        }

        if (i < reelsToProcess.length - 1) {
          await new Promise((resolve) => setTimeout(resolve, 5000));
        }
      }

      await loadReels();

      alert(
        `Embedding generation completed!\n\nSuccessful: ${successCount}\nFailed: ${failedCount}`
      );
    } catch (error) {
      console.error(
        '[ReelVault] Unable to generate missing embeddings:',
        error
      );
      alert(
        'Unable to generate embeddings. Check the browser console and FastAPI terminal.'
      );
    } finally {
      setGeneratingEmbeddings(false);
    }
  }

  const favoriteCount = reels.filter((reel) => reel.isFavorite).length;
  const analyzedCount = reels.filter((reel) => reel.aiStatus === 'completed').length;
  const embeddedCount = reels.filter((reel) => reel.embedding?.length).length;

  const insightData = (() => {
    const categoryCounts = new Map<string, number>();
    const tagCounts = new Map<string, number>();
    const monthCounts = new Map<string, number>();
    const monthlyCategoryCounts = new Map<string, Map<string, number>>();

    for (const reel of reels) {
      const date = new Date(reel.savedAt);
      const monthKey = !Number.isNaN(date.getTime())
        ? `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
        : '';

      if (monthKey) {
        monthCounts.set(monthKey, (monthCounts.get(monthKey) || 0) + 1);
      }

      for (const item of reel.aiCategories || []) {
        categoryCounts.set(item, (categoryCounts.get(item) || 0) + 1);
        if (monthKey) {
          const monthMap = monthlyCategoryCounts.get(monthKey) || new Map<string, number>();
          monthMap.set(item, (monthMap.get(item) || 0) + 1);
          monthlyCategoryCounts.set(monthKey, monthMap);
        }
      }

      for (const item of reel.aiTags || []) {
        const tag = item.trim();
        if (tag) tagCounts.set(tag, (tagCounts.get(tag) || 0) + 1);
      }
    }

    const topCategories = [...categoryCounts.entries()]
      .sort((a, b) => b[1] - a[1]).slice(0, 5);
    const topTags = [...tagCounts.entries()]
      .sort((a, b) => b[1] - a[1]).slice(0, 8);
    // Always show a rolling 12-month timeline, including months with no saves.
    // This keeps the chart readable even when all Reels were saved in one month.
    const now = new Date();
    const months: [string, number][] = [];

    for (let offset = 11; offset >= 0; offset--) {
      const monthDate = new Date(now.getFullYear(), now.getMonth() - offset, 1);
      const monthKey = `${monthDate.getFullYear()}-${String(monthDate.getMonth() + 1).padStart(2, '0')}`;
      months.push([monthKey, monthCounts.get(monthKey) || 0]);
    }

    const maxMonth = Math.max(1, ...months.map((item) => item[1]));
    const maxCategory = Math.max(1, ...topCategories.map((item) => item[1]));
    const totalCategory = topCategories.reduce((sum, item) => sum + item[1], 0);
    const palette = ['#5796f5', '#55c2d8', '#8c78ee', '#e6a45b', '#d875a5'];

    const stackedSeries = topCategories.map(([name], seriesIndex) => {
      const values = months.map(([month]) => monthlyCategoryCounts.get(month)?.get(name) || 0);
      return { name, values, color: palette[seriesIndex % palette.length] };
    });

    return { topCategories, topTags, months, maxMonth, maxCategory, totalCategory, stackedSeries, palette };
  })();

  const activityChart = (() => {
    const width = 760;
    const height = 250;
    const left = 42;
    const right = 14;
    const top = 14;
    const bottom = 34;
    const plotWidth = width - left - right;
    const plotHeight = height - top - bottom;
    const totals = insightData.months.map((_, index) =>
      insightData.stackedSeries.reduce((sum, series) => sum + (series.values[index] || 0), 0)
    );
    const maxValue = Math.max(1, ...totals);
    const scale = maxValue * 1.12;
    const x = (index: number) => left + (insightData.months.length <= 1 ? plotWidth / 2 : index * plotWidth / (insightData.months.length - 1));
    const y = (value: number) => top + plotHeight - (value / scale) * plotHeight;
    let cumulative = insightData.months.map(() => 0);
    const layers = insightData.stackedSeries.map((series) => {
      const lower = [...cumulative];
      cumulative = cumulative.map((value, index) => value + (series.values[index] || 0));
      const upper = [...cumulative];
      const upperPath = upper.map((value, index) => `${index === 0 ? 'M' : 'L'} ${x(index)} ${y(value)}`).join(' ');
      const lowerPath = lower.map((_, index) => `L ${x(lower.length - 1 - index)} ${y(lower[lower.length - 1 - index])}`).join(' ');
      return { ...series, path: `${upperPath} ${lowerPath} Z`, line: upper.map((value, index) => `${index === 0 ? 'M' : 'L'} ${x(index)} ${y(value)}`).join(' ') };
    });
    return { width, height, left, top, plotWidth, plotHeight, maxValue, layers, y };
  })();

  const donutGradient = (() => {
    if (!insightData.totalCategory) return 'conic-gradient(#343947 0deg 360deg)';
    let current = 0;
    const segments = insightData.topCategories.map(([, count], index) => {
      const start = current;
      current += (count / insightData.totalCategory) * 360;
      return `${insightData.palette[index]} ${start}deg ${current}deg`;
    });
    return `conic-gradient(${segments.join(', ')})`;
  })();

  return (
    <div className={`rv-shell ${theme}`}>
      <style>{`
        * { box-sizing: border-box; }
        :root { color-scheme: dark; }
        .rv-shell { min-height:100vh; display:flex; background:#090b10; color:#e8ebf3; font-family:Inter,ui-sans-serif,system-ui,sans-serif; }
        .rv-sidebar { width:238px; flex:0 0 238px; background:#0c0e13; border-right:1px solid #20232c; padding:25px 15px 18px; display:flex; flex-direction:column; }
        .rv-brand { display:flex; align-items:center; gap:11px; padding:2px 10px 30px; font:800 20px Inter,ui-sans-serif,system-ui,sans-serif; letter-spacing:-.7px; color:#f4f5f8; }
        .rv-brandmark { width:36px; height:36px; border-radius:11px; background:linear-gradient(145deg,#397de8,#7765e9); display:grid; place-items:center; color:white; font-size:18px; box-shadow:0 5px 18px #426de744; }
        .rv-section-label { color:#656b7a; font-size:10px; font-weight:800; letter-spacing:1.3px; padding:16px 12px 9px; }
        .rv-nav { width:100%; border:1px solid transparent; background:transparent; color:#9298a7; border-radius:8px; display:flex; align-items:center; gap:12px; padding:11px 12px; margin:2px 0; text-align:left; font:600 12px Inter,ui-sans-serif,system-ui,sans-serif; cursor:pointer; transition:.18s ease; }
        .rv-nav:hover { background:#151923; color:#e4e8f1; }
        .rv-nav.active { background:#171c29; color:#a9c7ff; border-color:#252d40; box-shadow:inset 2px 0 #5796f5; }
        .rv-nav-count { margin-left:auto; color:#737b8e; font-size:10px; }
        .rv-sidebar-foot { margin-top:auto; border-top:1px solid #20232c; padding:16px 10px 0; color:#717887; font-size:10px; line-height:1.7; }
        .rv-main { min-width:0; flex:1; padding:28px 34px 38px; max-width:1600px; margin:0 auto; width:100%; }
        .rv-topbar { display:flex; justify-content:space-between; align-items:center; gap:16px; margin-bottom:25px; }
        .rv-eyebrow { color:#727b8d; font-size:10px; font-weight:800; letter-spacing:1.3px; text-transform:uppercase; margin-bottom:8px; }
        .rv-heading { margin:0; color:#f2f4f8; font:750 26px Inter,ui-sans-serif,system-ui,sans-serif; letter-spacing:-.8px; }
        .rv-subtitle { color:#858d9e; font-size:12px; margin:7px 0 0; }
        .rv-actions { display:flex; align-items:center; gap:9px; flex-wrap:wrap; }
        .rv-button { border:1px solid #303541; background:#151922; color:#c1c7d3; border-radius:8px; padding:10px 14px; font:600 11px Inter,ui-sans-serif,system-ui,sans-serif; cursor:pointer; transition:.18s ease; }
        .rv-button:hover { border-color:#536b9a; color:#e9f0ff; background:#1a2231; }
        .rv-button:disabled { opacity:.5; cursor:wait; }
        .rv-button.primary { background:#397de8; border-color:#397de8; color:#fff; box-shadow:0 5px 18px #397de833; }
        .rv-button.primary:hover { background:#4b8af0; }
        .rv-card { background:#11141b; border:1px solid #252a35; border-radius:13px; box-shadow:0 8px 24px #00000016; }
        .rv-stat-grid { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:13px; margin-bottom:15px; }
        .rv-stat { padding:16px 18px; min-height:105px; }
        .rv-stat-top { display:flex; justify-content:space-between; align-items:center; color:#8a92a2; font-size:10px; font-weight:700; letter-spacing:.4px; }
        .rv-stat-icon { width:29px; height:29px; border-radius:8px; display:grid; place-items:center; background:#1b2639; color:#78aaff; font-size:14px; }
        .rv-stat-value { color:#f2f4f8; font:750 25px Inter,ui-sans-serif,system-ui,sans-serif; margin-top:9px; letter-spacing:-.6px; }
        .rv-stat-note { color:#727b8c; font-size:10px; margin-top:3px; }
        .rv-panel-title { font:700 13px Inter,ui-sans-serif,system-ui,sans-serif; color:#e6eaf2; margin:0; }
        .rv-panel-sub { font-size:10px; color:#81899a; margin:5px 0 0; }
        .rv-panel-head { display:flex; justify-content:space-between; align-items:flex-start; gap:12px; margin-bottom:15px; }
        .rv-insight-grid { display:grid; grid-template-columns:minmax(0,1.55fr) minmax(280px,1fr); gap:14px; }
        .rv-panel { padding:19px; }
        .rv-chart-panel { grid-column:1 / -1; }
        .rv-chart-wrap { width:100%; overflow:hidden; }
        .rv-area-chart { width:100%; height:auto; display:block; overflow:visible; }
        .rv-chart-gridline { stroke:#292e39; stroke-width:1; stroke-dasharray:3 5; }
        .rv-chart-axis { fill:#747d8e; font-size:10px; }
        .rv-chart-legend { display:flex; flex-wrap:wrap; gap:13px; justify-content:center; margin-top:10px; }
        .rv-legend-item { display:flex; align-items:center; gap:6px; color:#929aaa; font-size:10px; }
        .rv-legend-dot { width:7px; height:7px; border-radius:2px; display:inline-block; }
        .rv-chart-lower { display:grid; grid-template-columns:minmax(0,1fr) minmax(0,1fr); gap:14px; }
        .rv-radar { display:block; width:100%; max-width:320px; margin:0 auto; }
        .rv-radar-grid { fill:none; stroke:#303643; stroke-width:1; }
        .rv-radar-axis { stroke:#303643; stroke-width:1; }
        .rv-radar-label { fill:#929aaa; font-size:10px; }
        .rv-donut-layout { display:flex; align-items:center; justify-content:center; gap:22px; min-height:190px; flex-wrap:wrap; }
        .rv-donut { width:150px; height:150px; border-radius:50%; position:relative; flex:0 0 150px; box-shadow:0 0 24px #0005; }
        .rv-donut:after { content:''; position:absolute; inset:26px; border-radius:50%; background:#11141b; border:1px solid #292e39; }
        .rv-donut-legend { display:grid; gap:10px; min-width:125px; }
        .rv-donut-row { display:grid; grid-template-columns:8px 1fr auto; align-items:center; gap:8px; color:#aeb5c3; font-size:10px; }
        .rv-donut-row strong { color:#e5e9f1; font-weight:650; }
        .rv-category-row { margin:14px 0; }
        .rv-category-meta { display:flex; justify-content:space-between; gap:10px; font-size:10px; margin-bottom:7px; color:#aeb5c3; }
        .rv-track { height:6px; border-radius:20px; background:#252a35; overflow:hidden; }
        .rv-track-fill { height:100%; border-radius:20px; background:linear-gradient(90deg,#477fe8,#8d7cf0); }
        .rv-tag-cloud { display:flex; flex-wrap:wrap; gap:8px; }
        .rv-topic { border:1px solid #30334a; background:#1a1c2a; color:#a9a0f5; padding:7px 10px; border-radius:7px; font-size:10px; font-weight:600; }
        .rv-searchbar { display:flex; gap:9px; align-items:center; flex-wrap:wrap; margin:18px 0 14px; }
        .rv-input { flex:1; min-width:220px; border:1px solid #303541; border-radius:8px; padding:12px 14px; background:#0d1016; color:#e8ebf3; font:12px Inter,ui-sans-serif,system-ui,sans-serif; outline:none; }
        .rv-input::placeholder,.rv-textarea::placeholder { color:#687183; }
        .rv-input:focus,.rv-textarea:focus { border-color:#527fc8; box-shadow:0 0 0 3px #5796f51a; }
        .rv-chip { border:1px solid #303541; background:#151922; color:#929aaa; border-radius:7px; padding:7px 11px; font-size:10px; font-weight:600; cursor:pointer; }
        .rv-chip.active { color:#a9c7ff; background:#1a2940; border-color:#36527e; }
        .rv-reel-grid { display:grid; grid-template-columns:repeat(auto-fill,minmax(220px,1fr)); gap:14px; }
        .rv-reel-card { overflow:hidden; transition:transform .18s ease,box-shadow .18s ease; }
        .rv-reel-card:hover { transform:translateY(-2px); box-shadow:0 12px 28px #0005; border-color:#394355; }
        .rv-thumb { width:100%; height:170px; object-fit:cover; display:block; background:#191e28; }
        .rv-placeholder { height:170px; display:grid; place-items:center; background:linear-gradient(135deg,#171d2a,#202033); color:#7ca7f4; font-size:26px; }
        .rv-reel-body { padding:13px; }
        .rv-reel-caption { color:#c1c7d3; font-size:11px; line-height:1.55; min-height:51px; display:-webkit-box; -webkit-line-clamp:3; -webkit-box-orient:vertical; overflow:hidden; overflow-wrap:anywhere; }
        .rv-pill { display:inline-flex; background:#1a2940; color:#9dc1ff; border:1px solid #2c4264; border-radius:5px; padding:5px 7px; font-size:9px; font-weight:700; }
        .rv-muted { color:#7c8596; font-size:10px; }
        .rv-textarea { width:100%; resize:vertical; border:1px solid #303541; border-radius:9px; padding:13px; background:#0d1016; color:#e8ebf3; font:12px Inter,ui-sans-serif,system-ui,sans-serif; outline:none; }
        .rv-answer { background:#0d121c; border:1px solid #29364a; border-radius:10px; padding:17px; color:#d5dbe6; font-size:12px; line-height:1.8; white-space:pre-wrap; }
        .rv-source { display:block; padding:10px 12px; border:1px solid #303541; border-radius:8px; color:#9dc1ff; text-decoration:none; font-size:10px; line-height:1.5; background:#151922; }
        .rv-source:hover { border-color:#527fc8; background:#192234; }
        .rv-empty { text-align:center; padding:48px 20px; color:#828b9c; font-size:12px; }
        .rv-explore { margin-top:15px; padding:16px 18px; }
        .rv-explore-title { color:#e2e7f0; font-size:12px; font-weight:700; margin-bottom:11px; }
        .rv-suggestion { border:1px solid #303541; background:#151922; color:#c1c7d3; border-radius:7px; padding:8px 10px; font-size:10px; cursor:pointer; margin:0 6px 6px 0; }
        .rv-suggestion:hover { color:#fff; border-color:#527fc8; }
        @media(max-width:1000px) { .rv-sidebar{width:205px;flex-basis:205px}.rv-main{padding:24px 20px}.rv-stat-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.rv-insight-grid{grid-template-columns:1fr}.rv-chart-lower{grid-template-columns:1fr 1fr} }
        @media(max-width:680px) { .rv-shell{display:block}.rv-sidebar{width:100%;min-height:auto;padding:12px;display:block;border-right:0;border-bottom:1px solid #20232c}.rv-brand{padding:4px 8px 12px}.rv-section-label,.rv-sidebar-foot{display:none}.rv-nav{display:inline-flex;width:auto;margin-right:4px;padding:9px}.rv-main{padding:20px 13px}.rv-topbar{align-items:flex-start;flex-direction:column}.rv-stat-grid{gap:9px}.rv-stat{padding:13px;min-height:95px}.rv-stat-value{font-size:22px}.rv-reel-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.rv-thumb,.rv-placeholder{height:135px}.rv-chart-lower{grid-template-columns:1fr}.rv-donut-layout{gap:14px} }

        /* Light theme overrides */
        .rv-shell.light { color-scheme:light; background:#f4f6fa; color:#202938; }
        .rv-shell.light .rv-sidebar { background:#ffffff; border-right-color:#e4e8f0; }
        .rv-shell.light .rv-brand { color:#172033; }
        .rv-shell.light .rv-section-label { color:#929bad; }
        .rv-shell.light .rv-nav { color:#657086; }
        .rv-shell.light .rv-nav:hover { background:#f2f5fa; color:#243149; }
        .rv-shell.light .rv-nav.active { background:#edf3ff; color:#2864c5; border-color:#dce8ff; box-shadow:inset 2px 0 #397de8; }
        .rv-shell.light .rv-nav-count { color:#8993a5; }
        .rv-shell.light .rv-sidebar-foot { border-top-color:#e7ebf2; color:#7c8799; }
        .rv-shell.light .rv-eyebrow { color:#718099; }
        .rv-shell.light .rv-heading { color:#172033; }
        .rv-shell.light .rv-subtitle { color:#6e7a8e; }
        .rv-shell.light .rv-card { background:#ffffff; border-color:#e5e9f1; box-shadow:0 8px 24px rgba(26,43,72,.045); }
        .rv-shell.light .rv-panel-title { color:#202c40; }
        .rv-shell.light .rv-panel-sub { color:#7a8699; }
        .rv-shell.light .rv-stat-top { color:#718099; }
        .rv-shell.light .rv-stat-value { color:#172033; }
        .rv-shell.light .rv-stat-note,.rv-shell.light .rv-muted { color:#7b879a; }
        .rv-shell.light .rv-button { background:#ffffff; border-color:#dce2ec; color:#43516a; }
        .rv-shell.light .rv-button:hover { background:#f4f7fc; border-color:#b9c9e5; color:#1e4f9b; }
        .rv-shell.light .rv-button.primary { background:#397de8; border-color:#397de8; color:#ffffff; }
        .rv-shell.light .rv-chart-gridline { stroke:#e6eaf1; }
        .rv-shell.light .rv-chart-axis,.rv-shell.light .rv-radar-label { fill:#8490a3; }
        .rv-shell.light .rv-radar-grid,.rv-shell.light .rv-radar-axis { stroke:#e1e6ef; }
        .rv-shell.light .rv-donut:after { background:#ffffff; border-color:#e6eaf1; }
        .rv-shell.light .rv-donut-row { color:#5f6c82; }
        .rv-shell.light .rv-donut-row strong { color:#26344b; }
        .rv-shell.light .rv-track { background:#e9edf4; }
        .rv-shell.light .rv-topic { background:#f1f3ff; border-color:#e1e4fb; color:#6258bd; }
        .rv-shell.light .rv-input,.rv-shell.light .rv-textarea { background:#ffffff; border-color:#dce2ec; color:#26344b; }
        .rv-shell.light .rv-input::placeholder,.rv-shell.light .rv-textarea::placeholder { color:#9aa4b4; }
        .rv-shell.light .rv-chip { background:#ffffff; border-color:#e0e5ed; color:#718099; }
        .rv-shell.light .rv-chip.active { color:#245db7; background:#edf4ff; border-color:#cbdcff; }
        .rv-shell.light .rv-reel-caption { color:#46536a; }
        .rv-shell.light .rv-pill { background:#edf4ff; color:#2864c5; border-color:#d7e5ff; }
        .rv-shell.light .rv-answer { background:#f7f9fd; border-color:#dfe7f4; color:#344258; }
        .rv-shell.light .rv-source { background:#ffffff; border-color:#e0e5ed; color:#2864c5; }
        .rv-shell.light .rv-source:hover { background:#f5f8ff; border-color:#b9cdee; }
        .rv-shell.light .rv-explore-title { color:#26344b; }
        .rv-shell.light .rv-suggestion { background:#ffffff; border-color:#dfe5ef; color:#526078; }
        .rv-shell.light .rv-suggestion:hover { color:#245db7; border-color:#b9cdee; }
        .rv-shell.light .rv-empty { color:#7a8699; }
        .rv-shell.light .rv-reel-card:hover { border-color:#cbd7e8; box-shadow:0 12px 28px rgba(26,43,72,.09); }
        .rv-shell.light .rv-placeholder { background:linear-gradient(135deg,#edf2fa,#e5ebf6); color:#477fe8; }
        .rv-shell.light .rv-reel-body > div[style*="background"] { background:#f3f6fb !important; }
        .rv-shell.light .rv-reel-body > div[style*="border-top"] { border-top-color:#e5e9f1 !important; }
        .rv-shell.light .rv-stat-icon { background:#edf3ff; color:#397de8; }
        .rv-shell.light .rv-donut-layout { color:#26344b; }
        .rv-theme-toggle { width:100%; display:flex; align-items:center; justify-content:center; gap:9px; margin-top:18px; padding:10px 12px; border:1px solid #303541; border-radius:8px; background:#151922; color:#c1c7d3; font:600 11px Inter,ui-sans-serif,system-ui,sans-serif; cursor:pointer; transition:.18s ease; }
        .rv-theme-toggle:hover { border-color:#536b9a; color:#ffffff; }
        .rv-shell.light .rv-theme-toggle { background:#f7f9fc; border-color:#e0e5ed; color:#526078; }
        .rv-shell.light .rv-theme-toggle:hover { background:#edf3ff; border-color:#cbdcff; color:#245db7; }
      `}</style>

      <aside className="rv-sidebar">
        <div className="rv-brand">
          <span className="rv-brandmark">▶</span> ReelVault
        </div>

        <div className="rv-section-label">WORKSPACE</div>

        <button
          className={`rv-nav ${activeView === 'insights' ? 'active' : ''}`}
          onClick={() => setActiveView('insights')}
        >
          ▦ <span>Overview</span>
        </button>

        <button
          className={`rv-nav ${activeView === 'library' && filter === 'All Reels' ? 'active' : ''}`}
          onClick={() => {
            setActiveView('library');
            setFilter('All Reels');
          }}
        >
          ▤ <span>All Reels</span>
          <span className="rv-nav-count">{reels.length}</span>
        </button>

        <button
          className={`rv-nav ${activeView === 'library' && filter === 'Favorites' ? 'active' : ''}`}
          onClick={() => {
            setActiveView('library');
            setFilter('Favorites');
          }}
        >
          ♡ <span>Favorites</span>
          <span className="rv-nav-count">{favoriteCount}</span>
        </button>

        <div className="rv-section-label">AI WORKSPACE</div>

        <button
          className={`rv-nav ${activeView === 'insights' ? 'active' : ''}`}
          onClick={() => setActiveView('insights')}
        >
          ◫ <span>Knowledge insights</span>
        </button>

        <button
          className={`rv-nav ${activeView === 'chat' ? 'active' : ''}`}
          onClick={() => setActiveView('chat')}
        >
          ✧ <span>Ask your Reels</span>
        </button>

        <button
          className="rv-theme-toggle"
          type="button"
          onClick={() => setTheme((current) => current === 'dark' ? 'light' : 'dark')}
          aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
        >
          <span aria-hidden="true">{theme === 'dark' ? '☀' : '☾'}</span>
          {theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
        </button>

        <div className="rv-sidebar-foot">
          <div style={{ fontWeight: 700, color: '#6f7585', marginBottom: 5 }}>
            PRIVATE BY DESIGN
          </div>
          Your collection is stored locally in this browser.
        </div>
      </aside>

      <main className="rv-main">
        {activeView === 'insights' && (
          <>
            <header className="rv-topbar">
              <div>
                <div className="rv-eyebrow">REELVAULT / PERSONAL ANALYTICS</div>
                <h1 className="rv-heading">Your knowledge, visualized.</h1>
                <p className="rv-subtitle">Explore the ideas and interests behind your saved Reels.</p>
              </div>
              <div className="rv-actions">
                <button className="rv-button" onClick={() => void loadReels()}>↻ Refresh data</button>
                <button className="rv-button primary" onClick={() => setActiveView('chat')}>✧ Ask your Reels</button>
              </div>
            </header>

            <section className="rv-stat-grid">
              {[
                { label: 'SAVED REELS', value: reels.length, icon: '▤', note: 'In your personal library' },
                { label: 'AI ANALYZED', value: analyzedCount, icon: '✧', note: `${reels.length ? Math.round(analyzedCount / reels.length * 100) : 0}% of your collection` },
                { label: 'VECTOR EMBEDDINGS', value: embeddedCount, icon: '◈', note: 'Available for semantic search' },
                { label: 'FAVORITES', value: favoriteCount, icon: '♡', note: 'Saved for quick access' },
              ].map((item) => (
                <div className="rv-card rv-stat" key={item.label}>
                  <div className="rv-stat-top"><span>{item.label}</span><span className="rv-stat-icon">{item.icon}</span></div>
                  <div className="rv-stat-value">{item.value.toLocaleString()}</div>
                  <div className="rv-stat-note">{item.note}</div>
                </div>
              ))}
            </section>

            <section className="rv-card rv-panel rv-chart-panel">
              <div className="rv-panel-head">
                <div>
                  <h2 className="rv-panel-title">Bookmarking activity over time</h2>
                  <p className="rv-panel-sub">Last 12 months · monthly saved Reel activity across your top AI categories</p>
                </div>
                <span className="rv-pill">LAST {insightData.months.length} MONTHS</span>
              </div>
              {insightData.months.length ? (
                <>
                  <div className="rv-chart-wrap">
                    <svg className="rv-area-chart" viewBox={`0 0 ${activityChart.width} ${activityChart.height}`} role="img" aria-label="Stacked area chart of monthly saved Reel categories">
                      {[0, 1, 2, 3].map((tick) => {
                        const y = activityChart.top + activityChart.plotHeight - tick * activityChart.plotHeight / 3;
                        return <g key={tick}><line className="rv-chart-gridline" x1={activityChart.left} x2={activityChart.width - 14} y1={y} y2={y} /><text className="rv-chart-axis" x="5" y={y + 3}>{Math.round(activityChart.maxValue * tick / 3)}</text></g>;
                      })}
                      {activityChart.layers.map((layer) => <path key={layer.name} d={layer.path} fill={layer.color} fillOpacity=".22" stroke={layer.color} strokeWidth="1.5" />)}
                      {insightData.months.map(([month], index) => <text key={month} className="rv-chart-axis" textAnchor="middle" x={activityChart.left + (insightData.months.length <= 1 ? activityChart.plotWidth / 2 : index * activityChart.plotWidth / (insightData.months.length - 1))} y={activityChart.height - 8}>{new Date(`${month}-01T12:00:00`).toLocaleDateString(undefined, { month: 'short' })}</text>)}
                    </svg>
                  </div>
                  <div className="rv-chart-legend">
                    {activityChart.layers.map((layer) => <span className="rv-legend-item" key={layer.name}><i className="rv-legend-dot" style={{ background: layer.color }} />{layer.name}</span>)}
                  </div>
                </>
              ) : <div className="rv-empty">Your bookmarking activity will appear here as you save Reels.</div>}
            </section>

            <section className="rv-chart-lower" style={{ marginTop: 14 }}>
              <div className="rv-card rv-panel">
                <div className="rv-panel-head"><div><h2 className="rv-panel-title">Category fingerprint</h2><p className="rv-panel-sub">Your strongest content interests</p></div></div>
                {insightData.topCategories.length ? (() => {
                  const size = 260; const center = 130; const radius = 83; const count = insightData.topCategories.length;
                  const point = (index: number, value: number) => { const angle = -Math.PI / 2 + index * 2 * Math.PI / count; return `${center + Math.cos(angle) * radius * value},${center + Math.sin(angle) * radius * value}`; };
                  const values = insightData.topCategories.map(([, value]) => value / insightData.maxCategory);
                  const polygon = values.map((value, index) => point(index, value)).join(' ');
                  return <svg className="rv-radar" viewBox={`0 0 ${size} ${size}`} role="img" aria-label="Radar chart of Reel categories">
                    {[.25,.5,.75,1].map((level) => <polygon key={level} className="rv-radar-grid" points={insightData.topCategories.map((_, index) => point(index, level)).join(' ')} />)}
                    {insightData.topCategories.map(([name], index) => { const angle = -Math.PI / 2 + index * 2 * Math.PI / count; const tx = center + Math.cos(angle) * 112; const ty = center + Math.sin(angle) * 112; return <g key={name}><line className="rv-radar-axis" x1={center} y1={center} x2={center + Math.cos(angle) * radius} y2={center + Math.sin(angle) * radius} /><text className="rv-radar-label" x={tx} y={ty} textAnchor={tx < center - 8 ? 'end' : tx > center + 8 ? 'start' : 'middle'} dominantBaseline="middle">{name.length > 13 ? `${name.slice(0, 12)}…` : name}</text></g>; })}
                    <polygon points={polygon} fill="#5796f5" fillOpacity=".25" stroke="#5796f5" strokeWidth="2" />
                    {values.map((value, index) => { const coords = point(index, value).split(','); return <circle key={index} cx={coords[0]} cy={coords[1]} r="3.5" fill="#8cb8ff" stroke="#11141b" strokeWidth="1.5" />; })}
                  </svg>;
                })() : <div className="rv-empty">Analyze Reels to build your category fingerprint.</div>}
              </div>

              <div className="rv-card rv-panel">
                <div className="rv-panel-head"><div><h2 className="rv-panel-title">Domain distribution</h2><p className="rv-panel-sub">Share of analyzed Reels across your top categories</p></div><span className="rv-muted">{insightData.topCategories.length} labels</span></div>
                {insightData.totalCategory ? <div className="rv-donut-layout">
                  <div className="rv-donut" style={{ background: donutGradient }} />
                  <div className="rv-donut-legend">
                    {insightData.topCategories.map(([name, count], index) => <div className="rv-donut-row" key={name}><i className="rv-legend-dot" style={{ background: insightData.palette[index] }} /><span>{name}</span><strong>{(count / insightData.totalCategory * 100).toFixed(1)}%</strong></div>)}
                  </div>
                </div> : <div className="rv-empty">Category distribution will appear after AI analysis.</div>}
                {insightData.totalCategory > 0 && <div style={{ borderTop: '1px solid #252a35', paddingTop: 11, color: '#7f899a', fontSize: 10 }}>{insightData.totalCategory} category assignments across analyzed Reels</div>}
              </div>
            </section>

            <section className="rv-insight-grid" style={{ marginTop: 14 }}>
              <div className="rv-card rv-panel"><div className="rv-panel-head"><div><h2 className="rv-panel-title">Topics you explore</h2><p className="rv-panel-sub">Frequently appearing AI-generated tags</p></div></div>
                {insightData.topTags.length ? <div className="rv-tag-cloud">{insightData.topTags.map(([tag, count]) => <span className="rv-topic" key={tag}>#{tag} <span style={{ color: '#7e83a5' }}>· {count}</span></span>)}</div> : <div className="rv-empty">Your AI topics will appear here after analysis.</div>}
              </div>
              <div className="rv-card rv-panel"><div className="rv-panel-head"><div><h2 className="rv-panel-title">Your AI workspace</h2><p className="rv-panel-sub">Turn saved content into useful knowledge</p></div><span className="rv-stat-icon">✧</span></div>
                <p style={{ fontSize: 11, color: '#929aaa', lineHeight: 1.8 }}>Ask questions across your saved Reels and get concise answers grounded in the content you have collected.</p>
                <button className="rv-button primary" onClick={() => setActiveView('chat')}>Explore your knowledge →</button>
              </div>
            </section>

            <section className="rv-card rv-explore">
              <div className="rv-explore-title">✦ What would you like to explore next?</div>
              {['What fitness and fat-loss tips have I saved?', 'Summarize the Java and backend concepts in my Reels', 'What topics do I save most often?'].map((question) => <button className="rv-suggestion" key={question} onClick={() => { setChatQuestion(question); setActiveView('chat'); }}>{question}</button>)}
            </section>
            <p className="rv-muted" style={{ marginTop: 13 }}>Insights are calculated from your local collection. Category and topic charts include AI-analyzed Reels only.</p>
          </>
        )}

        {activeView === 'library' && (
          <>
            <header className="rv-topbar">
              <div>
                <div className="rv-eyebrow">YOUR COLLECTION</div>
                <h1 className="rv-heading">
                  {filter === 'All Reels' ? 'Reel library' : 'Your favorites'}
                </h1>
                <p className="rv-subtitle">
                  Everything worth saving, organized in one place.
                </p>
              </div>

              <div className="rv-actions">
                <button
                  className="rv-button"
                  disabled={generatingEmbeddings}
                  onClick={() => void handleGenerateMissingEmbeddings()}
                >
                  {generatingEmbeddings ? 'Generating…' : '◈ Generate embeddings'}
                </button>

                <button
                  className="rv-button"
                  onClick={() => {
                    void (async () => {
                      await loadReels();
                      await processPendingReels();
                    })();
                  }}
                >
                  ↻ Refresh
                </button>
              </div>
            </header>

            <div className="rv-card" style={{ padding: 15 }}>
              <div className="rv-searchbar">
                <input
                  className="rv-input"
                  placeholder="Search captions, topics, tags or summaries…"
                  value={search}
                  onChange={(event) => {
                    setSearch(event.target.value);
                    setSemanticSearchActive(false);
                    setSemanticSearchMessage('');
                    setSemanticScores({});
                  }}
                />

                <button
                  className="rv-button primary"
                  disabled={semanticSearching}
                  onClick={() => void handleSemanticSearch()}
                >
                  {semanticSearching ? 'Understanding…' : '✧ Search by meaning'}
                </button>

                <button
                  className="rv-button"
                  onClick={handleKeywordSearch}
                >
                  Keyword search
                </button>
              </div>

              {semanticSearchMessage && (
                <p style={{ fontSize: 11, color: '#7568c9', margin: '0 0 10px' }}>
                  {semanticSearchMessage}
                </p>
              )}

              <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap' }}>
                {categories.map((item) => (
                  <button
                    className={`rv-chip ${category === item ? 'active' : ''}`}
                    key={item}
                    onClick={() => setCategory(item)}
                  >
                    {item}
                  </button>
                ))}
              </div>
            </div>

            {loading ? (
              <div className="rv-empty">Loading your Reels…</div>
            ) : filteredReels.length === 0 ? (
              <div className="rv-card rv-empty">
                <div style={{ fontSize: 28, marginBottom: 10 }}>▤</div>
                <strong>No Reels found</strong>
                <p>
                  {semanticSearchActive
                    ? 'No Reels with embeddings match the selected filters.'
                    : 'Try another search or category.'}
                </p>
              </div>
            ) : (
              <section className="rv-reel-grid" style={{ marginTop: 16 }}>
                {filteredReels.map((reel) => {
                  const isAnalyzing = analyzingUrls.has(reel.url);

                  return (
                    <article className="rv-card rv-reel-card" key={reel.url}>
                      <a
                        href={reel.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{
                          display: 'block',
                          position: 'relative',
                          textDecoration: 'none',
                        }}
                        title="Open Instagram Reel"
                      >
                        {reel.thumbnail ? (
                          <img
                            className="rv-thumb"
                            src={reel.thumbnail}
                            alt="Instagram Reel thumbnail"
                          />
                        ) : (
                          <div className="rv-placeholder">▶</div>
                        )}

                        <span
                          style={{
                            position: 'absolute',
                            right: 10,
                            bottom: 9,
                            background: '#080a0dcc',
                            color: '#fff',
                            padding: '5px 8px',
                            borderRadius: 6,
                            fontSize: 10,
                          }}
                        >
                          ▶ Reel
                        </span>
                      </a>

                      <div className="rv-reel-body">
                        <div
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            gap: 8,
                            alignItems: 'center',
                          }}
                        >
                          <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                            {getReelCategories(reel).map((item) => (
                              <span className="rv-pill" key={item}>
                                {item}
                              </span>
                            ))}
                          </div>

                          <button
                            onClick={() => void toggleFavorite(reel)}
                            title="Toggle favorite"
                            style={{
                              border: 0,
                              background: 'transparent',
                              color: reel.isFavorite ? '#e16a91' : '#a0a5b2',
                              fontSize: 21,
                              cursor: 'pointer',
                            }}
                          >
                            {reel.isFavorite ? '♥' : '♡'}
                          </button>
                        </div>

                        {semanticSearchActive && (
                          <p className="rv-muted">
                            Similarity:{' '}
                            {((semanticScores[reel.url] ?? 0) * 100).toFixed(1)}%
                          </p>
                        )}

                        <p className="rv-reel-caption">
                          {reel.caption || 'No caption available'}
                        </p>

                        {reel.aiSummary && (
                          <div
                            style={{
                              background: '#171b24',
                              borderRadius: 8,
                              padding: 10,
                              marginTop: 9,
                            }}
                          >
                            <div
                              style={{
                                fontSize: 10,
                                fontWeight: 700,
                                color: '#9dbfff',
                                marginBottom: 5,
                              }}
                            >
                              ✧ AI SUMMARY
                            </div>
                            <p
                              style={{
                                fontSize: 11,
                                lineHeight: 1.55,
                                color: '#a2aabb',
                                margin: 0,
                              }}
                            >
                              {reel.aiSummary}
                            </p>
                          </div>
                        )}

                        {reel.aiTags?.length ? (
                          <div className="rv-tag-cloud" style={{ marginTop: 9 }}>
                            {reel.aiTags.slice(0, 5).map((tag) => (
                              <span className="rv-muted" key={tag}>
                                #{tag}
                              </span>
                            ))}
                          </div>
                        ) : null}

                        <button
                          className="rv-button"
                          style={{ width: '100%', marginTop: 12 }}
                          disabled={isAnalyzing || !reel.caption.trim()}
                          onClick={() => void handleAnalyzeReel(reel)}
                        >
                          {isAnalyzing
                            ? 'Analyzing…'
                            : reel.aiStatus === 'completed'
                              ? '↻ Analyze again'
                              : '✧ Analyze with AI'}
                        </button>

                        {reel.aiStatus === 'failed' && (
                          <p style={{ color: '#c75a6b', fontSize: 10 }}>
                            AI analysis failed. Please try again.
                          </p>
                        )}

                        <div
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            marginTop: 12,
                          }}
                        >
                          <span className="rv-muted">
                            {new Date(reel.savedAt).toLocaleDateString()}
                          </span>

                          <a
                            href={reel.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            style={{
                              fontSize: 11,
                              color: '#9dbfff',
                              textDecoration: 'none',
                              fontWeight: 700,
                            }}
                          >
                            Open Reel ↗
                          </a>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </section>
            )}
          </>
        )}

        {activeView === 'chat' && (
          <>
            <header className="rv-topbar">
              <div>
                <div className="rv-eyebrow">YOUR PERSONAL AI</div>
                <h1 className="rv-heading">Ask your Reels.</h1>
                <p className="rv-subtitle">
                  Find answers from the knowledge hidden in your saved collection.
                </p>
              </div>

              <span className="rv-pill">POWERED BY GEMINI</span>
            </header>

            <div className="rv-card" style={{ maxWidth: 900, padding: 24 }}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 12,
                  marginBottom: 20,
                }}
              >
                <span className="rv-brandmark">✧</span>
                <div>
                  <div
                    style={{
                      font: '700 14px Inter, ui-sans-serif, system-ui',
                      color: '#e6eaf2',
                    }}
                  >
                    ReelVault AI
                  </div>
                  <div className="rv-muted">
                    Answers based on your saved Reels
                  </div>
                </div>
              </div>

              <label
                style={{
                  display: 'block',
                  fontSize: 12,
                  fontWeight: 700,
                  color: '#b9c1cf',
                  marginBottom: 9,
                }}
              >
                What would you like to explore?
              </label>

              <textarea
                className="rv-textarea"
                value={chatQuestion}
                onChange={(event) => setChatQuestion(event.target.value)}
                placeholder="Example: What fat-loss tips have I saved?"
                rows={4}
              />

              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 12,
                  flexWrap: 'wrap',
                  marginTop: 12,
                }}
              >
                <span className="rv-muted">
                  ReelVault searches your embedded Reels and grounds the answer
                  in their content.
                </span>

                <button
                  className="rv-button primary"
                  disabled={chatLoading || !chatQuestion.trim()}
                  onClick={() => void handleAskYourReels()}
                >
                  {chatLoading ? 'Searching your library…' : '✧ Ask ReelVault'}
                </button>
              </div>

              {chatError && (
                <p style={{ color: '#c75a6b', fontSize: 12, marginTop: 14 }}>
                  {chatError}
                </p>
              )}

              {chatLoading && (
                <p style={{ color: '#929aaa', fontSize: 12, marginTop: 18 }}>
                  Finding relevant Reels and preparing your answer…
                </p>
              )}

              {chatAnswer && (
                <div style={{ marginTop: 24 }}>
                  <div className="rv-eyebrow">REELVAULT'S RESPONSE</div>
                  <div className="rv-answer">{chatAnswer}</div>

                  {chatSources.length > 0 && (
                    <div style={{ marginTop: 20 }}>
                      <h3
                        className="rv-panel-title"
                        style={{ marginBottom: 10 }}
                      >
                        Sources from your collection
                      </h3>

                      <div style={{ display: 'grid', gap: 8 }}>
                        {chatSources.map((reel, index) => (
                          <a
                            className="rv-source"
                            key={reel.url}
                            href={reel.url}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            <strong>Reel {index + 1}</strong> ·{' '}
                            {(reel.aiSummary ||
                              reel.caption ||
                              'Saved Instagram Reel').slice(0, 180)}{' '}
                            ↗
                          </a>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </>
        )}
      </main>
    </div>
  );
}

export default App;