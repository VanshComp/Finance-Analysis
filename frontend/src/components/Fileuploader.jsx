import React, { useState, useRef, useEffect, useCallback } from "react";
import {
  Container,
  Row,
  Col,
  Card,
  Form,
  Button,
  OverlayTrigger,
  Tooltip,
  Alert,
  Spinner,
} from "react-bootstrap";
import { motion } from "framer-motion";
import { useNavigate } from "react-router-dom"; // Ensure react-router-dom is installed: npm install react-router-dom
export default function FileAnalysisUploader({ historyFile = null }) {
  const navigate = useNavigate(); // Added for programmatic navigation
  const [file, setFile] = useState(null);
  const [predictionFile, setPredictionFile] = useState(null); // New state for separate prediction file
  const [dragActive, setDragActive] = useState(false);
  const [predictionDragActive, setPredictionDragActive] = useState(false); // New drag state for prediction
  const [isMasterFile, setIsMasterFile] = useState(false);
  const [params, setParams] = useState({
    algorithm: "KMeans",
    daysAhead: "10",
    windowSize: "10",
    clusters: "3",
    rsiPeriod: "14",
    adxPeriod: "14",
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [predictionLoading, setPredictionLoading] = useState(false);
  const uploadRef = useRef(null);
  const predictionUploadRef = useRef(null); // New ref for prediction upload
 
  // Separate API bases: 8050 for analysis, 8051 for LSTM-RL prediction
  const ANALYSIS_BASE = "http://localhost:8050";
  const PREDICTION_BASE = "http://localhost:8051";
  const handleFile = (files) => {
    if (files && files[0]) {
      setFile(files[0]);
      setError(null);
    }
  };
  // New handler for prediction file
  const handlePredictionFile = (files) => {
    if (files && files[0]) {
      setPredictionFile(files[0]);
      setError(null);
    }
  };
  const handleDrag = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") setDragActive(true);
    else if (e.type === "dragleave") setDragActive(false);
  };
  // New drag handlers for prediction
  const handlePredictionDrag = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") setPredictionDragActive(true);
    else if (e.type === "dragleave") setPredictionDragActive(false);
  };
  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0])
      handleFile(e.dataTransfer.files);
  };
  // New drop handler for prediction
  const handlePredictionDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setPredictionDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0])
      handlePredictionFile(e.dataTransfer.files);
  };
  const handleChangeFile = (e) => handleFile(e.target.files);
  // New change handler for prediction file
  const handleChangePredictionFile = (e) => handlePredictionFile(e.target.files);
  const handleChangeParams = (e) =>
    setParams({ ...params, [e.target.name]: e.target.value });
  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!file) {
      setError("Please select a file.");
      return;
    }
    setLoading(true);
    setError(null);
    const formData = new FormData();
    formData.append("file", file);
    formData.append("params", JSON.stringify(params));
    formData.append("isMasterFile", isMasterFile.toString());
    try {
      // Analyze request (use ANALYSIS_BASE)
      const response = await fetch(`${ANALYSIS_BASE}/analyze`, {
        method: "POST",
        body: formData,
      });
      if (!response.ok)
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      const data = await response.json();
      if (data.error) throw new Error(data.error);
      // Save file to history (use ANALYSIS_BASE)
      const saveResponse = await fetch(`${ANALYSIS_BASE}/save-file`, {
        method: "POST",
        body: formData,
      });
      if (!saveResponse.ok)
        throw new Error(`Save failed: ${saveResponse.statusText}`);
      // Navigate to new results page instead of rendering inline
      navigate('/analysis-results', {
        state: {
          results: data,
          file: file.name,
          params,
          isMasterFile
        }
      });
    } catch (err) {
      setError(`Analysis failed: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };
  const handleRunPrediction = async () => {
    if (!predictionFile) { // Use predictionFile instead of file
      setError("No prediction file available. Please upload a file for prediction first.");
      return;
    }
    setPredictionLoading(true);
    setError(null);
    const formData = new FormData();
    formData.append("file", predictionFile); // Use predictionFile
    try {
      // Run prediction (use PREDICTION_BASE)
      const response = await fetch(`${PREDICTION_BASE}/run-rl-prediction`, {
        method: "POST",
        body: formData,
      });
      if (!response.ok)
        throw new Error(`Prediction failed: HTTP ${response.status}: ${response.statusText}`);
      const data = await response.json();
      if (data.error) throw new Error(data.error);
      // Auto-download the predicted file
      const link = document.createElement('a');
      link.href = `${PREDICTION_BASE}/download/${data.outputFile}`;
      link.download = data.outputFile;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      // Optional: Show success message
      alert(`Prediction complete! File "${data.outputFile}" has been downloaded. It includes appended next-day predicted Close values using LSTM + REINFORCE RL.`);
    } catch (err) {
      setError(`LSTM-RL Prediction failed: ${err.message}`);
    } finally {
      setPredictionLoading(false);
    }
  };
  const runAnalysisFromHistory = useCallback(async (filename) => {
    setLoading(true);
    setError(null);
    try {
      // Analyze history (use ANALYSIS_BASE)
      const response = await fetch(`${ANALYSIS_BASE}/analyze-history`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ filename, params: { ...params, isMasterFile } }),
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = await response.json();
      if (data.error) throw new Error(data.error);
      // Navigate to new results page
      navigate('/analysis-results', {
        state: {
          results: data,
          file: filename,
          params,
          isMasterFile
        }
      });
    } catch (err) {
      setError(`Analysis from history failed: ${err.message}`);
    } finally {
      setLoading(false);
    }
  }, [params, isMasterFile, navigate]); // Added dependencies for useCallback
  useEffect(() => {
    if (historyFile) {
      runAnalysisFromHistory(historyFile);
    }
  }, [historyFile, runAnalysisFromHistory]); // Added runAnalysisFromHistory to deps
  const renderTooltip = (text) => <Tooltip>{text}</Tooltip>;
  if (error && !loading && !predictionLoading) {
    return (
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        className="container mt-4"
      >
        <Alert
          variant="danger"
          onClose={() => setError(null)}
          dismissible
          className="shadow-lg"
        >
          <div className="d-flex align-items-center">
            <i className="fas fa-exclamation-triangle me-2"></i>
            {error}
          </div>
        </Alert>
      </motion.div>
    );
  }
  return (
    <Container
      fluid
      style={{
        height: "88vh",
        marginTop: "1vh",
        backgroundColor: "#f8f9fa",
        borderRadius: "12px",
        boxShadow: "0 4px 20px rgba(0,0,0,0.05)",
        border: "1px solid #dcdcdc",
        overflowY: "scroll",
        overflowX: "hidden",
        scrollbarWidth: "none",
        msOverflowStyle: "none",
      }}
    >
      <Row className="justify-content-center gap-3 align-items-stretch">
        {/* File Upload Card for Analysis */}
        <Col xs={12} md={8}>
          <Card
            ref={uploadRef}
            className={`text-center p-3 rounded-4 border-2 shadow-sm d-flex align-items-center justify-content-center ${
              dragActive
                ? "border-primary bg-light"
                : "border-secondary bg-white"
            }`}
            onDragEnter={handleDrag}
            onDragOver={handleDrag}
            onDragLeave={handleDrag}
            onDrop={handleDrop}
            style={{
              transition: "all 0.3s",
              cursor: "pointer",
              minHeight: "200px",
              marginTop: "2vh",
            }}
          >
            <input
              type="file"
              id="file-upload"
              onChange={handleChangeFile}
              style={{ display: "none" }}
              accept=".csv,.xlsx"
            />
            <label
              htmlFor="file-upload"
              className="d-flex flex-column align-items-center w-100 h-100 justify-content-center"
            >
              <div
                className="rounded-circle d-flex align-items-center justify-content-center mb-2"
                style={{
                  width: "90px",
                  height: "90px",
                  backgroundColor: dragActive ? "#cce5ff" : "#e9ecef",
                  transition: "all 0.3s",
                }}
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  fill="none"
                  viewBox="0 0 24 24"
                  strokeWidth={1.5}
                  stroke={dragActive ? "#0d6efd" : "#6c757d"}
                  width="36"
                  height="36"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M3 16.5V19a2.25 2.25 0 002.25 2.25h13.5A2.25 2.25 0 0021 19v-2.5M7.5 10.5L12 6m0 0l4.5 4.5M12 6v12"
                  />
                </svg>
              </div>
              {file ? (
                <p
                  className="fw-medium text-truncate"
                  style={{ maxWidth: "160px" }}
                >
                  📄 {file.name}
                </p>
              ) : (
                <>
                  <p className="fw-bold mb-1">Drag & Drop Your File</p>
                  <p className="text-muted mb-0">
                    or{" "}
                    <span className="text-primary text-decoration-underline">
                      Browse
                    </span>
                  </p>
                </>
              )}
            </label>
          </Card>
        </Col>
        {/* Analysis Parameters Card */}
        <Col xs={12} md={8}>
          <Card className="p-3 rounded-4 shadow-sm border-1 border-light h-100">
            <Card.Title className="mb-3 fw-bold border-bottom pb-1">
              Analysis Parameters
            </Card.Title>
            <Form
              onSubmit={handleSubmit}
              className="gap-2 d-flex flex-column"
            >
              {/* Master File Toggle */}
              <Row className="mb-3">
                <Col>
                  <Form.Group>
                    <Form.Label>File Type</Form.Label>
                    <Form.Check
                      type="switch"
                      id="master-file-toggle"
                      label={isMasterFile ? "Master File (Multi-Symbol, 3-Condition Analysis)" : "Normal File (Single-Symbol)"}
                      checked={isMasterFile}
                      onChange={(e) => setIsMasterFile(e.target.checked)}
                      className="mb-2"
                    />
                    {isMasterFile && (
                      <small className="text-muted d-block">
                        ✨ Master mode analyzes multiple symbols and checks 3 conditions:
                        <ul className="mt-1 mb-0 small">
                          <li>📊 Delivery times {'>'} 3% in 2-3 days</li>
                          <li>💰 Amount {'>'} 1% market cap (single day)</li>
                          <li>📈 Accumulation {'>'} 2% market cap in 15 days</li>
                          <li>Auto-generates highlighted Excel with qualifying rows</li>
                        </ul>
                      </small>
                    )}
                  </Form.Group>
                </Col>
              </Row>
              <Row className="mb-2">
                <Col>
                  <Form.Group>
                    <Form.Label>Clustering Algorithm</Form.Label>
                    <OverlayTrigger
                      overlay={renderTooltip(
                        "Select the clustering method for grouping data"
                      )}
                    >
                      <Form.Select
                        name="algorithm"
                        value={params.algorithm}
                        onChange={handleChangeParams}
                      >
                        <option>KMeans</option>
                      </Form.Select>
                    </OverlayTrigger>
                  </Form.Group>
                </Col>
                <Col>
                  <Form.Group>
                    <Form.Label>Prediction Horizon (Days Ahead)</Form.Label>
                    <OverlayTrigger
                      overlay={renderTooltip(
                        "Number of days ahead for price prediction"
                      )}
                    >
                      <Form.Control
                        type="number"
                        name="daysAhead"
                        value={params.daysAhead}
                        onChange={handleChangeParams}
                      />
                    </OverlayTrigger>
                  </Form.Group>
                </Col>
              </Row>
              <Row className="mb-2">
                <Col>
                  <Form.Group>
                    <Form.Label>Window Size (Days)</Form.Label>
                    <OverlayTrigger
                      overlay={renderTooltip(
                        "Number of past days to use for rolling analysis"
                      )}
                    >
                      <Form.Control
                        type="number"
                        name="windowSize"
                        value={params.windowSize}
                        onChange={handleChangeParams}
                      />
                    </OverlayTrigger>
                  </Form.Group>
                </Col>
                <Col>
                  <Form.Group>
                    <Form.Label>Number of Clusters</Form.Label>
                    <OverlayTrigger
                      overlay={renderTooltip(
                        "Applicable for KMeans/Hierarchical clustering"
                      )}
                    >
                      <Form.Control
                        type="number"
                        name="clusters"
                        value={params.clusters}
                        onChange={handleChangeParams}
                      />
                    </OverlayTrigger>
                  </Form.Group>
                </Col>
              </Row>
              <Row className="mb-2">
                <Col>
                  <Form.Group>
                    <Form.Label>RSI Period</Form.Label>
                    <OverlayTrigger
                      overlay={renderTooltip(
                        "Number of periods for RSI calculation"
                      )}
                    >
                      <Form.Control
                        type="number"
                        name="rsiPeriod"
                        value={params.rsiPeriod}
                        onChange={handleChangeParams}
                      />
                    </OverlayTrigger>
                  </Form.Group>
                </Col>
                <Col>
                  <Form.Group>
                    <Form.Label>ADX Period</Form.Label>
                    <OverlayTrigger
                      overlay={renderTooltip(
                        "Number of periods for ADX calculation"
                      )}
                    >
                      <Form.Control
                        type="number"
                        name="adxPeriod"
                        value={params.adxPeriod}
                        onChange={handleChangeParams}
                      />
                    </OverlayTrigger>
                  </Form.Group>
                </Col>
              </Row>
              <Button
                type="submit"
                className="mt-2 w-100 fw-bold"
                style={{
                  backgroundColor: "#0d6efd",
                  border: "none",
                  height: "45px",
                }}
                disabled={loading}
              >
                {loading ? (
                  <>
                    <Spinner
                      animation="border"
                      size="sm"
                      className="me-2"
                    />
                    {isMasterFile ? 'Running Master Analysis...' : 'Running Analysis...'}
                  </>
                ) : (
                  isMasterFile ? 'Run Master Analysis' : 'Run Analysis'
                )}
              </Button>
              <small className="text-muted text-center d-block mt-1">
                This will navigate to a dedicated results page after completion.
              </small>
            </Form>
          </Card>
        </Col>
        {/* New Separate LSTM-RL Prediction Card */}
        <Col xs={12} md={8}>
          <Card
            ref={predictionUploadRef}
            className={`text-center p-3 rounded-4 border-2 shadow-sm d-flex align-items-center justify-content-center ${
              predictionDragActive
                ? "border-info bg-light"
                : "border-secondary bg-white"
            }`}
            onDragEnter={handlePredictionDrag}
            onDragOver={handlePredictionDrag}
            onDragLeave={handlePredictionDrag}
            onDrop={handlePredictionDrop}
            style={{
              transition: "all 0.3s",
              cursor: "pointer",
              minHeight: "200px",
              marginTop: "2vh",
            }}
          >
            <input
              type="file"
              id="prediction-file-upload"
              onChange={handleChangePredictionFile}
              style={{ display: "none" }}
              accept=".csv,.xlsx"
            />
            <label
              htmlFor="prediction-file-upload"
              className="d-flex flex-column align-items-center w-100 h-100 justify-content-center"
            >
              <div
                className="rounded-circle d-flex align-items-center justify-content-center mb-2"
                style={{
                  width: "90px",
                  height: "90px",
                  backgroundColor: predictionDragActive ? "#d1ecf1" : "#e9ecef",
                  transition: "all 0.3s",
                }}
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  fill="none"
                  viewBox="0 0 24 24"
                  strokeWidth={1.5}
                  stroke={predictionDragActive ? "#17a2b8" : "#6c757d"}
                  width="36"
                  height="36"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M3 16.5V19a2.25 2.25 0 002.25 2.25h13.5A2.25 2.25 0 0021 19v-2.5M7.5 10.5L12 6m0 0l4.5 4.5M12 6v12"
                  />
                </svg>
              </div>
              {predictionFile ? (
                <p
                  className="fw-medium text-truncate"
                  style={{ maxWidth: "160px" }}
                >
                  📄 {predictionFile.name}
                </p>
              ) : (
                <>
                  <p className="fw-bold mb-1">Drag & Drop Prediction File</p>
                  <p className="text-muted mb-0">
                    or{" "}
                    <span className="text-info text-decoration-underline">
                      Browse
                    </span>
                  </p>
                </>
              )}
            </label>
          </Card>
          {/* New LSTM-RL Prediction Button (Always Visible After Prediction File Upload) */}
          {predictionFile && (
            <div className="text-center mt-3">
              <Button
                onClick={handleRunPrediction}
                variant="info"
                disabled={predictionLoading}
                className="fw-bold"
                style={{ width: "100%", height: "45px" }}
              >
                {predictionLoading ? (
                  <>
                    <Spinner animation="border" size="sm" className="me-1" />
                    Running LSTM-RL Prediction...
                  </>
                ) : (
                  "🚀 Run LSTM-RL Prediction & Download File"
                )}
              </Button>
              <small className="text-muted d-block mt-1">
                Upload a file above and click to run LSTM + REINFORCE RL prediction. Downloads updated file with next-day Close predictions. Use this file for analysis if desired.
              </small>
            </div>
          )}
        </Col>
        {/* Removed inline Results Section - Now handled via navigation */}
      </Row>
    </Container>
  );
}