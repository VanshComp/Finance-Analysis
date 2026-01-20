// components/AnalysisResults.jsx - Create this new file for displaying results
import React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Container, Button, Card, Row, Col, Alert } from 'react-bootstrap';
import Analysis from './Analysis'; // Reuse existing Analysis component - adjust path if needed

export default function AnalysisResults() {
  const location = useLocation();
  const navigate = useNavigate();
  const { results, file, params, isMasterFile } = location.state || {};

  return (
    <Container fluid className="p-4">

      {/* Main Results */}
      <Row>
        <Col xs={12}>
          <Card className="h-100">
            <Card.Body>
              <Analysis results={results} file={file} />
            </Card.Body>
          </Card>
        </Col>
      </Row>

      {/* Additional Actions (for non-master files) */}
      {!isMasterFile && (
        <Row className="mt-3">
          <Col className="text-center">
            <Button 
              variant="success" 
              className="me-2"
              onClick={() => {
                const sym = results.summary?.metrics?.symbol || "DABUR";
                window.location.href = `/predictive?symbol=${sym}.NS`;
              }}
            >
              Go to Live Predictive for {results.summary?.metrics?.symbol || "Stock"}
            </Button>
          </Col>
        </Row>
      )}
    </Container>
  );
}