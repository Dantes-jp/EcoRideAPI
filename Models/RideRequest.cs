using System.ComponentModel.DataAnnotations;

namespace EcoRideAPI.Models;

public class RideRequest
{
    [Key]
    public int Id { get; set; }
    public string Pickup { get; set; }
    public string Dropoff { get; set; }
    public int UserId { get; set; }
    public string? Status { get; set; }
    public decimal Fare { get; set; }
    public DateTime RequestedAt { get; set; }
}