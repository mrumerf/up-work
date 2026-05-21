import React, { useEffect } from 'react'
import ai from './ai'

import './index.css'


const getMatchColor = (level) => {
    switch (level) {
        case "Excellent":
            return "#16a34a";
        case "Good":
            return "#2563eb";
        case "Average":
            return "#ca8a04";
        case "Poor":
            return "#dc2626";
        default:
            return "#64748b";
    }
};

const getActionColor = (action) => {
    switch (action) {
        case "Apply":
            return "#16a34a";
        case "Maybe Apply":
            return "#f59e0b";
        case "Skip":
            return "#ef4444";
        default:
            return "#64748b";
    }
};

const Popup = () => {

    const handleStart = async () => {

        const tabs = await browser.tabs.query({ active: true, currentWindow: true })
        const tab = tabs[0]

        const KEY = "AIzaSyDzZFXSjkh8jgsgwhEvY988pNtw2Pba__U"

        if (!tab.id) return console.log('no tab id found')

        const scripting = await browser.scripting.executeScript({
            target: { tabId: tab.id },

            func: async () => {

                window.scrollTo(0, 1000)

                await new Promise((resolve) =>
                    setTimeout(resolve, 1000)
                )

                const articles = Array.from(
                    document.querySelectorAll('[data-ev-label="search_result_impression"]>article')
                ).map(item => ({
                    text: item.innerText,
                    link: item.querySelector('a')?.href,
                    uid: item.dataset.evJobUid
                }))

                const sections = Array.from(
                    document.querySelectorAll('[data-test="job-tile-list"]>section')
                ).map(item => ({
                    text: item.innerText,
                    link: item.querySelector('a')?.href,
                    uid: item.dataset.dataEvOpening_uid
                }))



                return articles.length > 0 ? articles : sections


            },
        })

        const jobs = scripting[0].result

        try {
            const res = await fetch(
                `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-lite:generateContent?key=${KEY}`,
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                    },
                    body: JSON.stringify({
                        contents: [
                            {
                                parts: [
                                    {
                                        text: ai(jobs)
                                    },
                                ],
                            },
                        ],
                    }),
                }
            )

            const data = await res.json()

            const result = data.candidates?.[0]?.content?.parts?.[0]?.text

            const finalResult = JSON.parse(result)

            setData(finalResult)

        } catch (err) {
            console.log("Fetch Error:", err)
        }

    }

    const [data, setData] = useState({});

    const [search, setSearch] = useState("");
    const [filterMatch, setFilterMatch] = useState("All");
    const [filterAction, setFilterAction] = useState("All");

    const [sortBy, setSortBy] = useState("score");
    const [sortOrder, setSortOrder] = useState("desc");

    const parsedData = useMemo(() => {
        let arr = Object.entries(data).map(([uid, value]) => ({
            uid,
            ...value
        }));

        // Search
        if (search.trim()) {
            const s = search.toLowerCase();

            arr = arr.filter((item) => {
                return (
                    item.reason.toLowerCase().includes(s) ||
                    item.matchLevel.toLowerCase().includes(s) ||
                    item.recommendedAction.toLowerCase().includes(s) ||
                    item.strengths.some((x) => x.toLowerCase().includes(s)) ||
                    item.redFlags.some((x) => x.toLowerCase().includes(s))
                );
            });
        }

        // Filters
        if (filterMatch !== "All") {
            arr = arr.filter((item) => item.matchLevel === filterMatch);
        }

        if (filterAction !== "All") {
            arr = arr.filter(
                (item) => item.recommendedAction === filterAction
            );
        }

        // Sorting
        arr.sort((a, b) => {
            let valA = a[sortBy];
            let valB = b[sortBy];

            if (typeof valA === "string") {
                valA = valA.toLowerCase();
                valB = valB.toLowerCase();
            }

            if (sortOrder === "asc") {
                return valA > valB ? 1 : -1;
            }

            return valA < valB ? 1 : -1;
        });

        return arr;
    }, [data, search, filterMatch, filterAction, sortBy, sortOrder]);

    return (
        <div style={styles.wrapper}>
            {/* Header */}
            <div style={styles.topBar}>
                <div>
                    <h1 style={styles.heading}>AI Job Match Dashboard</h1>
                    <p style={styles.subHeading}>
                        Smart filtering, sorting, and scoring overview
                    </p>
                    <button className='start-btn' onClick={handleStart}>Start</button>
                </div>

                <div style={styles.statsContainer}>
                    <div style={styles.statCard}>
                        <span style={styles.statValue}>
                            {parsedData.length}
                        </span>
                        <span style={styles.statLabel}>Results</span>
                    </div>

                    <div style={styles.statCard}>
                        <span style={styles.statValue}>
                            {
                                parsedData.filter(
                                    (x) => x.recommendedAction === "Apply"
                                ).length
                            }
                        </span>
                        <span style={styles.statLabel}>Apply</span>
                    </div>
                </div>
            </div>

            {/* Controls */}
            <div style={styles.controls}>
                <input
                    type="text"
                    placeholder="Search jobs..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    style={styles.searchInput}
                />

                <select
                    value={filterMatch}
                    onChange={(e) => setFilterMatch(e.target.value)}
                    style={styles.select}
                >
                    <option value="All">All Match Levels</option>
                    <option value="Excellent">Excellent</option>
                    <option value="Good">Good</option>
                    <option value="Average">Average</option>
                    <option value="Poor">Poor</option>
                </select>

                <select
                    value={filterAction}
                    onChange={(e) => setFilterAction(e.target.value)}
                    style={styles.select}
                >
                    <option value="All">All Actions</option>
                    <option value="Apply">Apply</option>
                    <option value="Maybe Apply">Maybe Apply</option>
                    <option value="Skip">Skip</option>
                </select>

                <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value)}
                    style={styles.select}
                >
                    <option value="score">Sort by Score</option>
                    <option value="confidence">Sort by Confidence</option>
                    <option value="matchLevel">Sort by Match</option>
                </select>

                <button
                    onClick={() =>
                        setSortOrder((prev) =>
                            prev === "asc" ? "desc" : "asc"
                        )
                    }
                    style={styles.sortButton}
                >
                    {sortOrder === "asc" ? "ASC ↑" : "DESC ↓"}
                </button>
            </div>

            {/* Cards */}
            <div style={styles.grid}>
                {parsedData.map((item) => (
                    <div key={item.uid} style={styles.card}>
                        <div style={styles.cardHeader}>
                            <div>
                                <div style={styles.score}>
                                    {item.score}
                                </div>

                                <div
                                    style={{
                                        ...styles.matchBadge,
                                        backgroundColor: getMatchColor(
                                            item.matchLevel
                                        )
                                    }}
                                >
                                    {item.matchLevel}
                                </div>
                            </div>

                            <div
                                style={{
                                    ...styles.actionBadge,
                                    backgroundColor: getActionColor(
                                        item.recommendedAction
                                    )
                                }}
                            >
                                {item.recommendedAction}
                            </div>
                        </div>

                        <p style={styles.reason}>{item.reason}</p>

                        <div style={styles.section}>
                            <div style={styles.sectionTitle}>
                                Strengths
                            </div>

                            <div style={styles.tagContainer}>
                                {item.strengths.map((strength, idx) => (
                                    <span key={idx} style={styles.goodTag}>
                                        {strength}
                                    </span>
                                ))}
                            </div>
                        </div>

                        <div style={styles.section}>
                            <div style={styles.sectionTitle}>
                                Red Flags
                            </div>

                            <div style={styles.tagContainer}>
                                {item.redFlags.map((flag, idx) => (
                                    <span key={idx} style={styles.badTag}>
                                        {flag}
                                    </span>
                                ))}
                            </div>
                        </div>

                        <div style={styles.footer}>
                            <div style={styles.confidence}>
                                Confidence: {item.confidence}%
                            </div>

                            <a
                                href={item.link}
                                target="_blank"
                                rel="noreferrer"
                                style={styles.link}
                            >
                                Open →
                            </a>
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
}

const styles = {
    wrapper: {
        minHeight: "100vh",
        background: "#0f172a",
        color: "white",
        padding: "24px",
        fontFamily:
            "Inter, system-ui, sans-serif"
    },

    topBar: {
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        marginBottom: "24px",
        gap: "20px",
        flexWrap: "wrap"
    },

    heading: {
        fontSize: "32px",
        margin: 0,
        fontWeight: 700
    },

    subHeading: {
        color: "#94a3b8",
        marginTop: "6px"
    },

    statsContainer: {
        display: "flex",
        gap: "12px"
    },

    statCard: {
        background: "#1e293b",
        padding: "14px 20px",
        borderRadius: "16px",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        minWidth: "90px"
    },

    statValue: {
        fontSize: "22px",
        fontWeight: 700
    },

    statLabel: {
        color: "#94a3b8",
        fontSize: "13px"
    },

    controls: {
        display: "flex",
        flexWrap: "wrap",
        gap: "12px",
        marginBottom: "24px"
    },

    searchInput: {
        flex: 1,
        minWidth: "240px",
        background: "#1e293b",
        border: "1px solid #334155",
        color: "white",
        padding: "12px 14px",
        borderRadius: "12px",
        outline: "none"
    },

    select: {
        background: "#1e293b",
        border: "1px solid #334155",
        color: "white",
        padding: "12px",
        borderRadius: "12px",
        outline: "none"
    },

    sortButton: {
        background: "#2563eb",
        border: "none",
        color: "white",
        padding: "12px 16px",
        borderRadius: "12px",
        cursor: "pointer",
        fontWeight: 600
    },

    grid: {
        display: "grid",
        gridTemplateColumns:
            "repeat(auto-fit, minmax(340px, 1fr))",
        gap: "20px"
    },

    card: {
        background: "#111827",
        border: "1px solid #1e293b",
        borderRadius: "20px",
        padding: "20px",
        boxShadow:
            "0 10px 25px rgba(0,0,0,0.25)"
    },

    cardHeader: {
        display: "flex",
        justifyContent: "space-between",
        alignItems: "flex-start",
        marginBottom: "14px"
    },

    score: {
        fontSize: "40px",
        fontWeight: 800,
        lineHeight: 1
    },

    matchBadge: {
        marginTop: "8px",
        display: "inline-block",
        padding: "6px 12px",
        borderRadius: "999px",
        fontSize: "12px",
        fontWeight: 700
    },

    actionBadge: {
        padding: "8px 14px",
        borderRadius: "999px",
        fontSize: "12px",
        fontWeight: 700
    },

    reason: {
        color: "#cbd5e1",
        lineHeight: 1.6
    },

    section: {
        marginTop: "18px"
    },

    sectionTitle: {
        marginBottom: "10px",
        fontWeight: 700
    },

    tagContainer: {
        display: "flex",
        flexWrap: "wrap",
        gap: "8px"
    },

    goodTag: {
        background: "rgba(22,163,74,0.15)",
        color: "#4ade80",
        padding: "8px 10px",
        borderRadius: "10px",
        fontSize: "13px"
    },

    badTag: {
        background: "rgba(239,68,68,0.15)",
        color: "#f87171",
        padding: "8px 10px",
        borderRadius: "10px",
        fontSize: "13px"
    },

    footer: {
        marginTop: "22px",
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center"
    },

    confidence: {
        color: "#94a3b8",
        fontSize: "14px"
    },

    link: {
        color: "#60a5fa",
        textDecoration: "none",
        fontWeight: 600
    }
};

export default Popup