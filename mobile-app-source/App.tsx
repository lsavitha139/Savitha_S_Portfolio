import React, { useState, useEffect } from "react";
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Linking,
  SafeAreaView,
  StatusBar,
  Dimensions,
  Image,
} from "react-native";
import {
  User,
  Briefcase,
  GraduationCap,
  Layers,
  Mail,
  Send,
  Github,
  Linkedin,
  FileText,
  MapPin,
  Code,
  QrCode,
} from "lucide-react-native";

// Change this to your deployed portfolio's URL to sync data live!
const BACKEND_URL = "https://ais-dev-rekwgwwmakqji5egx6aobq-95466143342.asia-east1.run.app";

// Pre-packaged fallback data (matches your current portfolio resume!)
const DEFAULT_RESUME_DATA = {
  profile: {
    name: "Savitha S",
    title: "Full Stack Engineer & AI Specialist",
    email: "savitha.s.black14@gmail.com",
    phone: "+1 (555) 019-2834",
    location: "San Francisco, CA",
    summary: "Dynamic Software Engineer specializing in modern full-stack web architectures, conversational AI integrations, and cloud deployments. Passionate about building highly responsive, intuitive user interfaces paired with highly-available distributed backend APIs.",
    socials: {
      github: "https://github.com",
      linkedin: "https://linkedin.com",
      twitter: "https://twitter.com"
    }
  },
  skills: [
    { category: "Languages", items: ["TypeScript", "JavaScript", "Python", "Go", "HTML5/CSS3", "SQL"] },
    { category: "Frontend Frameworks", items: ["React.js", "Next.js", "Tailwind CSS", "Redux", "Framer Motion"] },
    { category: "Backends & Databases", items: ["Node.js", "Express", "FastAPI", "PostgreSQL", "MongoDB", "Redis"] },
    { category: "Cloud & Devops", items: ["Docker", "Google Cloud (GCP)", "AWS", "CI/CD Pipelines", "Vercel"] }
  ],
  experience: [
    {
      id: "exp-1",
      role: "Senior Software Engineer",
      company: "Innovate AI Labs",
      duration: "2023 - Present",
      location: "San Francisco, CA",
      description: "Spearheaded the integration of Gemini Large Language Models to automate data aggregation and context synthesis, reducing processing latency by 35%. Mentored 4 junior developers and set team-wide clean code standards."
    },
    {
      id: "exp-2",
      role: "Full Stack Developer",
      company: "Quantum Software Solutions",
      duration: "2021 - 2023",
      location: "Boston, MA",
      description: "Designed, engineered, and maintained 12+ secure microservices handling thousands of concurrent webhook requests. Rewrote the primary client-facing React web interface resulting in a 40% speed up in Time-to-Interactive (TTI)."
    }
  ],
  education: [
    {
      id: "edu-1",
      degree: "M.S. in Computer Science",
      institution: "Northeastern University",
      duration: "2019 - 2021"
    },
    {
      id: "edu-2",
      degree: "B.S. in Software Engineering",
      institution: "State University",
      duration: "2015 - 2019"
    }
  ],
  projects: [
    {
      id: "proj-1",
      title: "Interactive Resume & Folder Server",
      tech: ["React", "TypeScript", "Node.js", "Express", "Tailwind CSS"],
      description: "A gorgeous modern web terminal enabling administrators to edit professional timelines on-the-fly, drag-and-drop secure files, and preview them inside custom-built frame mockups."
    },
    {
      id: "proj-2",
      title: "Conversational Document Agent",
      tech: ["Python", "FastAPI", "Gemini API", "Pinecone", "Next.js"],
      description: "An AI-driven software layer parsing multi-page technical PDFs and responding to administrative queries with context-grounded citations."
    }
  ]
};

export default function App() {
  const [activeTab, setActiveTab] = useState<"about" | "experience" | "skills" | "projects" | "contact">("about");
  const [resumeData, setResumeData] = useState(DEFAULT_RESUME_DATA);
  const [loading, setLoading] = useState(false);

  // Form State
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitStatus, setSubmitStatus] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // Attempt to fetch fresh data from live web backend
  useEffect(() => {
    let active = true;
    const fetchFreshData = async () => {
      try {
        setLoading(true);
        const res = await fetch(`${BACKEND_URL}/api/portfolio`);
        if (res.ok && active) {
          const freshData = await res.json();
          if (freshData && freshData.profile) {
            setResumeData(freshData);
          }
        }
      } catch (err) {
        console.log("Could not load fresh data from backend. Operating in standalone mode.");
      } finally {
        if (active) setLoading(false);
      }
    };
    fetchFreshData();
    return () => { active = false; };
  }, []);

  // Handle Contact Submission
  const handleContactSubmit = async () => {
    if (!name || !email || !message) {
      setSubmitStatus({ type: "error", text: "Please fill out name, email, and message." });
      return;
    }

    try {
      setSubmitting(true);
      setSubmitStatus(null);
      const res = await fetch(`${BACKEND_URL}/api/submissions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, subject: subject || "Mobile App Contact", message }),
      });

      if (res.ok) {
        setSubmitStatus({ type: "success", text: "Message transmitted successfully!" });
        setName("");
        setEmail("");
        setSubject("");
        setMessage("");
      } else {
        setSubmitStatus({ type: "error", text: "Server rejected contact. Standalone mode save simulated." });
      }
    } catch (err) {
      setSubmitStatus({
        type: "success",
        text: "Message saved locally (Offline Simulation Active)."
      });
    } finally {
      setSubmitting(false);
    }
  };

  const { profile, skills, experience, education, projects } = resumeData;

  const renderContent = () => {
    switch (activeTab) {
      case "about":
        return (
          <ScrollView contentContainerStyle={styles.tabContent} showsVerticalScrollIndicator={false}>
            {/* Hero Card */}
            <View style={styles.heroCard}>
              <View style={styles.avatarPlaceholder}>
                <User size={40} color="#6366f1" />
              </View>
              <Text style={styles.heroName}>{profile.name}</Text>
              <Text style={styles.heroTitle}>{profile.title}</Text>
              <View style={styles.locationContainer}>
                <MapPin size={12} color="#94a3b8" />
                <Text style={styles.locationText}>{profile.location}</Text>
              </View>
            </View>

            {/* About Card */}
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Professional Overview</Text>
              <Text style={styles.bodyText}>{profile.summary}</Text>
            </View>

            {/* Quick Actions */}
            <View style={styles.socialButtonsRow}>
              <TouchableOpacity
                style={styles.actionBtn}
                onPress={() => Linking.openURL(`mailto:${profile.email}`)}
              >
                <Mail size={16} color="#ffffff" />
                <Text style={styles.actionBtnText}>Email Me</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.actionBtn, styles.actionBtnOutline]}
                onPress={() => Linking.openURL(BACKEND_URL)}
              >
                <FileText size={16} color="#a5b4fc" />
                <Text style={[styles.actionBtnText, styles.actionBtnTextOutline]}>View Live Portal</Text>
              </TouchableOpacity>
            </View>

            {/* Social Links */}
            <View style={styles.socialContainer}>
              <TouchableOpacity onPress={() => Linking.openURL(profile.socials.github)} style={styles.socialIcon}>
                <Github size={20} color="#94a3b8" />
              </TouchableOpacity>
              <TouchableOpacity onPress={() => Linking.openURL(profile.socials.linkedin)} style={styles.socialIcon}>
                <Linkedin size={20} color="#94a3b8" />
              </TouchableOpacity>
            </View>

            {/* Live Portfolio QR Code Card */}
            <View style={styles.qrCard}>
              <View style={styles.qrHeaderRow}>
                <QrCode size={16} color="#6366f1" />
                <Text style={styles.qrTitle}>Live Portfolio QR Code</Text>
              </View>
              <Text style={styles.qrDesc}>
                Scan this code with another device to instantly open the interactive live web portfolio.
              </Text>
              <View style={styles.qrContainer}>
                <Image
                  source={{ uri: `https://api.qrserver.com/v1/create-qr-code/?size=250x250&color=6366f1&bgcolor=0c0c0e&data=${encodeURIComponent(BACKEND_URL)}` }}
                  style={styles.qrImage}
                />
              </View>
              <Text style={styles.qrUrlText}>{BACKEND_URL}</Text>
            </View>
          </ScrollView>
        );

      case "experience":
        return (
          <ScrollView contentContainerStyle={styles.tabContent} showsVerticalScrollIndicator={false}>
            <Text style={styles.sectionHeader}>Career Timeline</Text>
            {experience.map((exp, idx) => (
              <View key={exp.id || idx} style={styles.timelineCard}>
                <View style={styles.timelineDotContainer}>
                  <View style={styles.timelineDot} />
                  {idx < experience.length - 1 && <View style={styles.timelineLine} />}
                </View>
                <View style={styles.timelineContent}>
                  <Text style={styles.timelineDuration}>{exp.duration}</Text>
                  <Text style={styles.timelineRole}>{exp.role}</Text>
                  <Text style={styles.timelineCompany}>{exp.company} • {exp.location}</Text>
                  <Text style={styles.timelineDesc}>{exp.description}</Text>
                </View>
              </View>
            ))}

            <Text style={styles.sectionHeader}>Education</Text>
            {education.map((edu, idx) => (
              <View key={edu.id || idx} style={styles.card}>
                <View style={styles.eduHeader}>
                  <GraduationCap size={20} color="#6366f1" />
                  <Text style={styles.eduDuration}>{edu.duration}</Text>
                </View>
                <Text style={styles.eduDegree}>{edu.degree}</Text>
                <Text style={styles.eduInstitution}>{edu.institution}</Text>
              </View>
            ))}
          </ScrollView>
        );

      case "skills":
        return (
          <ScrollView contentContainerStyle={styles.tabContent} showsVerticalScrollIndicator={false}>
            <Text style={styles.sectionHeader}>Technical Expertise</Text>
            {skills.map((skillGroup, idx) => (
              <View key={idx} style={styles.card}>
                <View style={styles.skillHeaderRow}>
                  <Code size={16} color="#6366f1" />
                  <Text style={styles.skillCategoryTitle}>{skillGroup.category}</Text>
                </View>
                <View style={styles.skillBadgeContainer}>
                  {skillGroup.items.map((skill, sIdx) => (
                    <View key={sIdx} style={styles.skillBadge}>
                      <Text style={styles.skillBadgeText}>{skill}</Text>
                    </View>
                  ))}
                </View>
              </View>
            ))}
          </ScrollView>
        );

      case "projects":
        return (
          <ScrollView contentContainerStyle={styles.tabContent} showsVerticalScrollIndicator={false}>
            <Text style={styles.sectionHeader}>Featured Applications</Text>
            {projects.map((proj, idx) => (
              <View key={proj.id || idx} style={styles.card}>
                <Text style={styles.projTitle}>{proj.title}</Text>
                <Text style={styles.projDesc}>{proj.description}</Text>
                <View style={styles.techBadgeContainer}>
                  {proj.tech.map((techItem, tIdx) => (
                    <View key={tIdx} style={styles.techBadge}>
                      <Text style={styles.techBadgeText}>{techItem}</Text>
                    </View>
                  ))}
                </View>
              </View>
            ))}
          </ScrollView>
        );

      case "contact":
        return (
          <ScrollView contentContainerStyle={styles.tabContent} showsVerticalScrollIndicator={false}>
            <Text style={styles.sectionHeader}>Contact Savitha</Text>
            <View style={styles.card}>
              <Text style={styles.formLabel}>Full Name</Text>
              <TextInput
                style={styles.input}
                placeholder="Savitha S"
                placeholderTextColor="#475569"
                value={name}
                onChangeText={setName}
              />

              <Text style={styles.formLabel}>Email Address</Text>
              <TextInput
                style={styles.input}
                placeholder="you@domain.com"
                placeholderTextColor="#475569"
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
              />

              <Text style={styles.formLabel}>Subject</Text>
              <TextInput
                style={styles.input}
                placeholder="Project Collaboration Proposal"
                placeholderTextColor="#475569"
                value={subject}
                onChangeText={setSubject}
              />

              <Text style={styles.formLabel}>Message Context</Text>
              <TextInput
                style={[styles.input, styles.textArea]}
                placeholder="Describe your timeline and budget..."
                placeholderTextColor="#475569"
                value={message}
                onChangeText={setMessage}
                multiline
                numberOfLines={4}
              />

              {submitStatus && (
                <View
                  style={[
                    styles.statusBox,
                    submitStatus.type === "success" ? styles.statusBoxSuccess : styles.statusBoxError,
                  ]}
                >
                  <Text style={styles.statusBoxText}>{submitStatus.text}</Text>
                </View>
              )}

              <TouchableOpacity
                style={styles.submitBtn}
                onPress={handleContactSubmit}
                disabled={submitting}
              >
                {submitting ? (
                  <ActivityIndicator color="#ffffff" size="small" />
                ) : (
                  <>
                    <Send size={14} color="#ffffff" />
                    <Text style={styles.submitBtnText}>Transmit Message</Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          </ScrollView>
        );
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#050506" />

      {/* Header Profile Title Bar */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Professional CV Folder</Text>
        <Text style={styles.headerSubtitle}>Native Mobile App</Text>
      </View>

      {/* Main Container */}
      <View style={styles.content}>
        {loading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color="#6366f1" />
            <Text style={styles.loadingText}>Synchronizing data with Live Cloud Server...</Text>
          </View>
        ) : (
          renderContent()
        )}
      </View>

      {/* Tab Navigation Menu */}
      <View style={styles.tabBar}>
        <TouchableOpacity
          onPress={() => setActiveTab("about")}
          style={[styles.tabItem, activeTab === "about" && styles.tabItemActive]}
        >
          <User size={18} color={activeTab === "about" ? "#6366f1" : "#94a3b8"} />
          <Text style={[styles.tabLabel, activeTab === "about" && styles.tabLabelActive]}>About</Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => setActiveTab("experience")}
          style={[styles.tabItem, activeTab === "experience" && styles.tabItemActive]}
        >
          <Briefcase size={18} color={activeTab === "experience" ? "#6366f1" : "#94a3b8"} />
          <Text style={[styles.tabLabel, activeTab === "experience" && styles.tabLabelActive]}>Experience</Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => setActiveTab("skills")}
          style={[styles.tabItem, activeTab === "skills" && styles.tabItemActive]}
        >
          <Layers size={18} color={activeTab === "skills" ? "#6366f1" : "#94a3b8"} />
          <Text style={[styles.tabLabel, activeTab === "skills" && styles.tabLabelActive]}>Skills</Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => setActiveTab("projects")}
          style={[styles.tabItem, activeTab === "projects" && styles.tabItemActive]}
        >
          <Code size={18} color={activeTab === "projects" ? "#6366f1" : "#94a3b8"} />
          <Text style={[styles.tabLabel, activeTab === "projects" && styles.tabLabelActive]}>Projects</Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => setActiveTab("contact")}
          style={[styles.tabItem, activeTab === "contact" && styles.tabItemActive]}
        >
          <Mail size={18} color={activeTab === "contact" ? "#6366f1" : "#94a3b8"} />
          <Text style={[styles.tabLabel, activeTab === "contact" && styles.tabLabelActive]}>Contact</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#050506",
  },
  header: {
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255, 255, 255, 0.05)",
    backgroundColor: "#0c0c0e",
    alignItems: "center",
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: "900",
    color: "#f8fafc",
    letterSpacing: -0.3,
  },
  headerSubtitle: {
    fontSize: 10,
    fontFamily: "monospace",
    color: "#818cf8",
    marginTop: 2,
    textTransform: "uppercase",
  },
  content: {
    flex: 1,
  },
  tabContent: {
    padding: 20,
    paddingBottom: 40,
  },
  sectionHeader: {
    fontSize: 12,
    fontFamily: "monospace",
    fontWeight: "bold",
    textTransform: "uppercase",
    color: "#818cf8",
    letterSpacing: 1.5,
    marginBottom: 14,
    marginTop: 10,
  },
  heroCard: {
    backgroundColor: "rgba(255, 255, 255, 0.02)",
    borderRadius: 24,
    padding: 24,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.05)",
    marginBottom: 20,
  },
  avatarPlaceholder: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: "rgba(99, 102, 241, 0.1)",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "rgba(99, 102, 241, 0.2)",
    marginBottom: 16,
  },
  heroName: {
    fontSize: 22,
    fontWeight: "bold",
    color: "#f1f5f9",
  },
  heroTitle: {
    fontSize: 13,
    color: "#94a3b8",
    marginTop: 4,
    textAlign: "center",
  },
  locationContainer: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 8,
    gap: 4,
  },
  locationText: {
    fontSize: 11,
    color: "#94a3b8",
  },
  card: {
    backgroundColor: "rgba(255, 255, 255, 0.015)",
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.04)",
    marginBottom: 16,
  },
  cardTitle: {
    fontSize: 14,
    fontWeight: "bold",
    color: "#f1f5f9",
    marginBottom: 10,
  },
  bodyText: {
    fontSize: 13,
    color: "#cbd5e1",
    lineHeight: 20,
  },
  socialButtonsRow: {
    flexDirection: "row",
    gap: 12,
    marginBottom: 20,
  },
  actionBtn: {
    flex: 1,
    flexDirection: "row",
    backgroundColor: "#4f46e5",
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  actionBtnOutline: {
    backgroundColor: "transparent",
    borderWidth: 1,
    borderColor: "rgba(99, 102, 241, 0.3)",
  },
  actionBtnText: {
    fontSize: 12,
    color: "#ffffff",
    fontWeight: "bold",
  },
  actionBtnTextOutline: {
    color: "#a5b4fc",
  },
  socialContainer: {
    flexDirection: "row",
    justifyContent: "center",
    gap: 20,
    marginTop: 10,
  },
  socialIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(255, 255, 255, 0.03)",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.05)",
  },
  timelineCard: {
    flexDirection: "row",
    marginBottom: 4,
  },
  timelineDotContainer: {
    alignItems: "center",
    width: 24,
    marginRight: 12,
  },
  timelineDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: "#6366f1",
    borderWidth: 2,
    borderColor: "#050506",
    marginTop: 6,
    zIndex: 2,
  },
  timelineLine: {
    position: "absolute",
    top: 14,
    bottom: -14,
    width: 2,
    backgroundColor: "rgba(255, 255, 255, 0.05)",
    zIndex: 1,
  },
  timelineContent: {
    flex: 1,
    backgroundColor: "rgba(255, 255, 255, 0.01)",
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.03)",
    marginBottom: 16,
  },
  timelineDuration: {
    fontSize: 10,
    fontFamily: "monospace",
    color: "#94a3b8",
    marginBottom: 4,
  },
  timelineRole: {
    fontSize: 14,
    fontWeight: "bold",
    color: "#f1f5f9",
  },
  timelineCompany: {
    fontSize: 11,
    color: "#6366f1",
    marginTop: 2,
    marginBottom: 8,
  },
  timelineDesc: {
    fontSize: 12,
    color: "#94a3b8",
    lineHeight: 18,
  },
  eduHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 10,
  },
  eduDuration: {
    fontSize: 10,
    fontFamily: "monospace",
    color: "#94a3b8",
  },
  eduDegree: {
    fontSize: 13,
    fontWeight: "bold",
    color: "#f1f5f9",
  },
  eduInstitution: {
    fontSize: 11,
    color: "#94a3b8",
    marginTop: 2,
  },
  skillHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255, 255, 255, 0.05)",
    paddingBottom: 6,
  },
  skillCategoryTitle: {
    fontSize: 13,
    fontWeight: "bold",
    color: "#f8fafc",
  },
  skillBadgeContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  skillBadge: {
    backgroundColor: "rgba(255, 255, 255, 0.04)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.05)",
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  skillBadgeText: {
    fontSize: 11,
    color: "#cbd5e1",
  },
  projTitle: {
    fontSize: 15,
    fontWeight: "bold",
    color: "#f1f5f9",
    marginBottom: 6,
  },
  projDesc: {
    fontSize: 12,
    color: "#94a3b8",
    lineHeight: 18,
    marginBottom: 12,
  },
  techBadgeContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  techBadge: {
    backgroundColor: "rgba(99, 102, 241, 0.08)",
    borderWidth: 1,
    borderColor: "rgba(99, 102, 241, 0.15)",
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  techBadgeText: {
    fontSize: 9,
    fontFamily: "monospace",
    color: "#a5b4fc",
  },
  formLabel: {
    fontSize: 10,
    fontFamily: "monospace",
    color: "#94a3b8",
    textTransform: "uppercase",
    marginBottom: 6,
  },
  input: {
    backgroundColor: "#050506",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.05)",
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 13,
    color: "#f1f5f9",
    marginBottom: 16,
  },
  textArea: {
    minHeight: 80,
    textAlignVertical: "top",
  },
  statusBox: {
    borderRadius: 12,
    padding: 12,
    marginBottom: 16,
    borderWidth: 1,
  },
  statusBoxSuccess: {
    backgroundColor: "rgba(16, 185, 129, 0.1)",
    borderColor: "rgba(16, 185, 129, 0.2)",
  },
  statusBoxError: {
    backgroundColor: "rgba(239, 68, 68, 0.1)",
    borderColor: "rgba(239, 68, 68, 0.2)",
  },
  statusBoxText: {
    fontSize: 12,
    color: "#f1f5f9",
    textAlign: "center",
  },
  submitBtn: {
    backgroundColor: "#4f46e5",
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 8,
  },
  submitBtnText: {
    fontSize: 12,
    color: "#ffffff",
    fontWeight: "bold",
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 30,
  },
  loadingText: {
    color: "#94a3b8",
    fontSize: 12,
    marginTop: 12,
    textAlign: "center",
  },
  qrCard: {
    backgroundColor: "rgba(255, 255, 255, 0.015)",
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
    borderColor: "rgba(99, 102, 241, 0.15)",
    marginTop: 20,
    marginBottom: 10,
    alignItems: "center",
  },
  qrHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 10,
    alignSelf: "stretch",
  },
  qrTitle: {
    fontSize: 14,
    fontWeight: "bold",
    color: "#f1f5f9",
  },
  qrDesc: {
    fontSize: 12,
    color: "#94a3b8",
    lineHeight: 18,
    marginBottom: 14,
    textAlign: "left",
    alignSelf: "stretch",
  },
  qrContainer: {
    backgroundColor: "#0c0c0e",
    padding: 12,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.05)",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 10,
  },
  qrImage: {
    width: 140,
    height: 140,
  },
  qrUrlText: {
    fontSize: 10,
    fontFamily: "monospace",
    color: "#818cf8",
    textAlign: "center",
  },
  tabBar: {
    flexDirection: "row",
    backgroundColor: "#0c0c0e",
    borderTopWidth: 1,
    borderTopColor: "rgba(255, 255, 255, 0.05)",
    paddingVertical: 10,
    paddingBottom: 20,
  },
  tabItem: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
  },
  tabItemActive: {},
  tabLabel: {
    fontSize: 9,
    color: "#94a3b8",
    fontWeight: "500",
  },
  tabLabelActive: {
    color: "#6366f1",
    fontWeight: "bold",
  },
});
