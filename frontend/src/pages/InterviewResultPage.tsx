import {
  useEffect,
  useState
} from "react";

import {
  Container,
  Typography,
  Button,
  Card,
  CardContent,
  CircularProgress
} from "@mui/material";

import {
  useNavigate
} from "react-router-dom";

import {
  getMyReports
} from "../services/reportService";

const InterviewResultPage = () => {

  const navigate =
    useNavigate();

  const [report,
    setReport] =
      useState<any>(null);

  const [loading,
    setLoading] =
      useState(true);

  useEffect(() => {

    loadReport();

  }, []);

  const loadReport =
    async () => {

      try {

        const reports =
          await getMyReports();

        if (
          reports &&
          reports.length > 0
        ) {

          setReport(
            reports[0]
          );

        }

      } catch (error) {

        console.error(error);

      } finally {

        setLoading(false);

      }

    };

  if (loading) {

    return (

      <Container
        sx={{
          mt: 8,
          textAlign: "center"
        }}
      >

        <CircularProgress />

      </Container>

    );

  }

  return (

    <Container
      maxWidth="md"
      sx={{ mt: 8 }}
    >

      <Card>

        <CardContent>

          <Typography
            variant="h4"
            gutterBottom
          >
            Interview Completed
          </Typography>

          <Typography
            sx={{ mb: 3 }}
          >
            Your interview has been evaluated.
          </Typography>

          {report && (

            <>

              <Typography>
                <strong>
                  Overall Score:
                </strong>
                {" "}
                {
                  report.overall_score
                }
              </Typography>

              <Typography>
                <strong>
                  Technical Score:
                </strong>
                {" "}
                {
                  report.technical_score
                }
              </Typography>

              <Typography>
                <strong>
                  Communication Score:
                </strong>
                {" "}
                {
                  report.communication_score
                }
              </Typography>

              <Typography>
                <strong>
                  Confidence Score:
                </strong>
                {" "}
                {
                  report.confidence_score
                }
              </Typography>

              <Typography
                sx={{ mt: 2 }}
              >
                <strong>
                  Strengths:
                </strong>
                {" "}
                {
                  report.strengths
                }
              </Typography>

              <Typography>
                <strong>
                  Weaknesses:
                </strong>
                {" "}
                {
                  report.weaknesses
                }
              </Typography>

              <Typography>
                <strong>
                  Recommendations:
                </strong>
                {" "}
                {
                  report.recommendations
                }
              </Typography>

            </>

          )}

          <Button
            variant="contained"
            sx={{ mt: 4 }}
            onClick={() =>
              navigate(
                "/student-dashboard"
              )
            }
          >
            Go To Dashboard
          </Button>

        </CardContent>

      </Card>

    </Container>

  );

};

export default InterviewResultPage;