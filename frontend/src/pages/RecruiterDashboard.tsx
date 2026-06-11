import {
  useEffect,
  useState
} from "react";

import {
  Container,
  Typography,
  Grid,
  Card,
  CardContent,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Dialog,
  DialogTitle,
  DialogContent,
  TextField,
  Button
} from "@mui/material";

import LogoutButton
from "../components/LogoutButton";

import {
  getDashboardData,
  getAnalytics
} from "../services/dashboardService";

import {
  createTemplate
} from "../services/templateService";

const RecruiterDashboard = () => {

  const [analytics, setAnalytics] =
    useState<any>(null);

  const [reports, setReports] =
    useState<any[]>([]);

  const [selectedReport,
    setSelectedReport] =
      useState<any>(null);

  const [title,
    setTitle] =
      useState("");

  const [roleName,
    setRoleName] =
      useState("");

  const [skills,
    setSkills] =
      useState("");

  const [totalQuestions,
    setTotalQuestions] =
      useState(2);

  const [generatedCode,
    setGeneratedCode] =
      useState("");

  useEffect(() => {

    loadData();

  }, []);

  const loadData =
    async () => {

      try {

        const analyticsData =
          await getAnalytics();

        const reportData =
          await getDashboardData();

        setAnalytics(
          analyticsData
        );

        setReports(
          reportData
        );

      } catch (error) {

        console.error(error);

      }

    };

  const handleCreateTemplate =
    async () => {

      try {

        const result =
          await createTemplate(
            title,
            roleName,
            skills,
            totalQuestions
          );

        setGeneratedCode(
          result.interviewCode
        );

        alert(
          "Interview Template Created Successfully"
        );

      } catch (error) {

        console.error(error);

        alert(
          "Failed to create template"
        );

      }

    };

  return (

    <Container sx={{ mt: 4 }}>

      <LogoutButton />

      <Typography
        variant="h4"
        gutterBottom
      >
        Recruiter Dashboard
      </Typography>

      <Card sx={{ mb: 4 }}>

        <CardContent>

          <Typography
            variant="h5"
            gutterBottom
          >
            Create Interview
          </Typography>

          <TextField
            fullWidth
            label="Title"
            sx={{ mb: 2 }}
            value={title}
            onChange={(e) =>
              setTitle(
                e.target.value
              )
            }
          />

          <TextField
            fullWidth
            label="Role Name"
            sx={{ mb: 2 }}
            value={roleName}
            onChange={(e) =>
              setRoleName(
                e.target.value
              )
            }
          />

          <TextField
            fullWidth
            label="Skills"
            sx={{ mb: 2 }}
            value={skills}
            onChange={(e) =>
              setSkills(
                e.target.value
              )
            }
          />

          <TextField
            fullWidth
            type="number"
            label="Total Questions"
            sx={{ mb: 2 }}
            value={totalQuestions}
            onChange={(e) =>
              setTotalQuestions(
                Number(
                  e.target.value
                )
              )
            }
          />

          <Button
            variant="contained"
            onClick={
              handleCreateTemplate
            }
          >
            Create Interview
          </Button>

          {generatedCode && (

            <Typography
              sx={{ mt: 2 }}
            >
              Interview Code:
              {" "}
              <strong>
                {generatedCode}
              </strong>
            </Typography>

          )}

        </CardContent>

      </Card>

      {analytics && (

        <Grid
          container
          spacing={2}
          sx={{ mb: 4 }}
        >

          <Grid size={3}>
            <Card>
              <CardContent>

                <Typography>
                  Total Candidates
                </Typography>

                <Typography variant="h5">
                  {
                    analytics.totalCandidates
                  }
                </Typography>

              </CardContent>
            </Card>
          </Grid>

          <Grid size={3}>
            <Card>
              <CardContent>

                <Typography>
                  Average Score
                </Typography>

                <Typography variant="h5">
                  {
                    analytics.averageScore
                  }
                </Typography>

              </CardContent>
            </Card>
          </Grid>

          <Grid size={3}>
            <Card>
              <CardContent>

                <Typography>
                  Highest Score
                </Typography>

                <Typography variant="h5">
                  {
                    analytics.highestScore
                  }
                </Typography>

              </CardContent>
            </Card>
          </Grid>

          <Grid size={3}>
            <Card>
              <CardContent>

                <Typography>
                  Lowest Score
                </Typography>

                <Typography variant="h5">
                  {
                    analytics.lowestScore
                  }
                </Typography>

              </CardContent>
            </Card>
          </Grid>

        </Grid>

      )}

      <Typography
        variant="h5"
        gutterBottom
      >
        Candidate Reports
      </Typography>

      <Table>

        <TableHead>

          <TableRow>

            <TableCell>
              Name
            </TableCell>

            <TableCell>
              Email
            </TableCell>

            <TableCell>
              Role
            </TableCell>

            <TableCell>
              Score
            </TableCell>

          </TableRow>

        </TableHead>

        <TableBody>

          {reports.map(
            (report) => (

              <TableRow
                key={report.id}
                hover
                onClick={() =>
                  setSelectedReport(
                    report
                  )
                }
                style={{
                  cursor:
                    "pointer"
                }}
              >

                <TableCell>
                  {report.name}
                </TableCell>

                <TableCell>
                  {report.email}
                </TableCell>

                <TableCell>
                  {report.role_name}
                </TableCell>

                <TableCell>
                  {report.overall_score}
                </TableCell>

              </TableRow>

            )
          )}

        </TableBody>

      </Table>

      <Dialog
        open={
          selectedReport !== null
        }
        onClose={() =>
          setSelectedReport(
            null
          )
        }
        maxWidth="sm"
        fullWidth
      >

        <DialogTitle>
          Candidate Report
        </DialogTitle>

        <DialogContent>

          {selectedReport && (

            <>

              <Typography>
                Technical Score:
                {" "}
                {
                  selectedReport.technical_score
                }
              </Typography>

              <Typography>
                Communication Score:
                {" "}
                {
                  selectedReport.communication_score
                }
              </Typography>

              <Typography>
                Confidence Score:
                {" "}
                {
                  selectedReport.confidence_score
                }
              </Typography>

              <Typography>
                Strengths:
                {" "}
                {
                  selectedReport.strengths
                }
              </Typography>

              <Typography>
                Weaknesses:
                {" "}
                {
                  selectedReport.weaknesses
                }
              </Typography>

              <Typography>
                Recommendations:
                {" "}
                {
                  selectedReport.recommendations
                }
              </Typography>

            </>

          )}

        </DialogContent>

      </Dialog>

    </Container>

  );

};

export default RecruiterDashboard;