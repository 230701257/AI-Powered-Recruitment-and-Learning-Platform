import {
  useEffect,
  useState
} from "react";
import LogoutButton
from "../components/LogoutButton";
import {
  useNavigate
} from "react-router-dom";

import {
  Container,
  Typography,
  TextField,
  Button,
  Card,
  CardContent,
  Grid
} from "@mui/material";

import {
  joinInterview,
  getStudentReports
} from "../services/studentDashboardService";
<LogoutButton />
const StudentDashboard = () => {

  const navigate =
    useNavigate();

  const [
    interviewCode,
    setInterviewCode
  ] = useState("");

  const [
    reports,
    setReports
  ] = useState<any[]>([]);

  useEffect(() => {

    loadReports();

  }, []);

  const loadReports =
    async () => {

      try {

        const data =
          await getStudentReports();

        setReports(data);

      } catch (error) {

        console.error(error);

      }

    };

  const handleJoin =
    async () => {

      try {

        const result =
          await joinInterview(
            interviewCode
          );

        navigate(
          `/interview/${result.interviewId}`
        );

      } catch {

        alert(
          "Invalid interview code"
        );

      }

    };

  return (

    <Container sx={{ mt: 4 }}>

      <Typography
        variant="h4"
        gutterBottom
      >
        Student Dashboard
      </Typography>

      <Card sx={{ mb: 4 }}>

        <CardContent>

          <Typography
            variant="h6"
          >
            Join Interview
          </Typography>

          <TextField
            fullWidth
            label="Interview Code"
            sx={{ mt: 2 }}
            value={interviewCode}
            onChange={(e) =>
              setInterviewCode(
                e.target.value
              )
            }
          />

          <Button
            variant="contained"
            sx={{ mt: 2 }}
            onClick={
              handleJoin
            }
          >
            Join Interview
          </Button>

        </CardContent>

      </Card>

      <Typography
        variant="h5"
        gutterBottom
      >
        My Reports
      </Typography>

      <Grid
        container
        spacing={2}
      >

        {reports.map(
          (report) => (

            <Grid
              key={report.id}
              size={6}
            >

              <Card>

                <CardContent>

                  <Typography>
                    Interview ID:
                    {" "}
                    {report.interview_id}
                  </Typography>

                  <Typography>
                    Overall Score:
                    {" "}
                    {report.overall_score}
                  </Typography>

                  <Typography>
                    Technical Score:
                    {" "}
                    {report.technical_score}
                  </Typography>

                  <Typography>
                    Communication Score:
                    {" "}
                    {report.communication_score}
                  </Typography>

                  <Typography>
                    Confidence Score:
                    {" "}
                    {report.confidence_score}
                  </Typography>

                  <Typography>
                    Strengths:
                    {" "}
                    {report.strengths}
                  </Typography>

                  <Typography>
                    Weaknesses:
                    {" "}
                    {report.weaknesses}
                  </Typography>

                  <Typography>
                    Recommendations:
                    {" "}
                    {report.recommendations}
                  </Typography>

                </CardContent>

              </Card>

            </Grid>

          )
        )}

      </Grid>

    </Container>

  );

};

export default StudentDashboard;